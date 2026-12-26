-- Core 0004: alur Ilmu Baku dengan jejak, uji ulang, dan status gugur.
-- Tahap: catatan_praktik -> rujukan_operasional -> baku -> arsip. Revisi = baris baru; yang lama diarsipkan dan menunjuk penggantinya.

create table public.ilmu (
  id               uuid primary key default gen_random_uuid(),
  pembuat_id       uuid not null references public.profiles(id) on delete restrict,
  judul            text not null,
  konteks          text not null default '',
  proses           text not null default '',
  hasil            text not null default '',
  refleksi         text not null default '',
  pilar_aksi       smallint check (pilar_aksi between 1 and 5),
  jalur            text,
  tahap            text not null default 'catatan_praktik'
                   check (tahap in ('catatan_praktik', 'rujukan_operasional', 'baku', 'arsip')),
  dibuat           timestamptz not null default now(),
  naik_baku_pada   timestamptz,
  digugurkan_pada  timestamptz,
  digantikan_oleh  uuid references public.ilmu(id) on delete set null
);
create index ilmu_tahap on public.ilmu (tahap, dibuat desc);

create table public.ilmu_dukungan (
  ilmu_id    uuid not null references public.ilmu(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  dibuat     timestamptz not null default now(),
  primary key (ilmu_id, profile_id)
);

create table public.ilmu_uji (
  id         uuid primary key default gen_random_uuid(),
  ilmu_id    uuid not null references public.ilmu(id) on delete cascade,
  penguji_id uuid not null references public.profiles(id) on delete restrict,
  hasil      text not null check (hasil in ('konsisten', 'berbeda', 'gagal')),
  catatan    text not null default '',
  dibuat     timestamptz not null default now()
);

create table public.ilmu_riwayat (
  id         bigint generated always as identity primary key,
  ilmu_id    uuid not null references public.ilmu(id) on delete cascade,
  tahap_lama text,
  tahap_baru text not null,
  oleh       uuid references public.profiles(id) on delete set null,
  alasan     text not null default '',
  dibuat     timestamptz not null default now()
);
create trigger trg_ilmu_riwayat_hanya_tambah before update or delete on public.ilmu_riwayat
  for each row execute function public.fn_tolak_ubah();

create table public.ilmu_draf (
  profile_id    uuid primary key references public.profiles(id) on delete cascade,
  progres_data  jsonb not null default '{}',
  gate_selesai  smallint not null default 0 check (gate_selesai between 0 and 6),
  diubah        timestamptz not null default now()
);

-- Ambang dukungan adalah kebijakan komunitas. Tidak ada angka bawaan: bila belum dikonfigurasi, promosi ditolak.
create or replace function public.ilmu_ambang() returns integer
language plpgsql stable
set search_path = public, pg_temp
as $$
declare v integer;
begin
  select (value ->> 'ambang_suara_ilmu_baku')::integer into v
  from public.app_settings where key = 'kebijakan_ilmu';
  if v is null or v < 1 then
    raise exception 'kebijakan_ilmu.ambang_suara_ilmu_baku belum dikonfigurasi di app_settings';
  end if;
  return v;
end;
$$;

-- Dipanggil dari server (Edge Function) setelah sesi terbukti. Pembuat tidak boleh mendukung ilmunya sendiri.
create or replace function public.ilmu_dukung(p_ilmu_id uuid, p_profile_id uuid) returns text
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare i public.ilmu; n integer;
begin
  select * into i from public.ilmu where id = p_ilmu_id for update;
  if not found then raise exception 'ilmu tidak ditemukan'; end if;
  if i.tahap not in ('catatan_praktik', 'rujukan_operasional') then
    raise exception 'ilmu pada tahap % tidak menerima dukungan', i.tahap;
  end if;
  if i.pembuat_id = p_profile_id then
    raise exception 'pembuat tidak boleh mendukung ilmunya sendiri';
  end if;
  insert into public.ilmu_dukungan (ilmu_id, profile_id) values (p_ilmu_id, p_profile_id)
    on conflict do nothing;
  select count(*) into n from public.ilmu_dukungan where ilmu_id = p_ilmu_id;
  if n >= public.ilmu_ambang() then
    update public.ilmu set tahap = 'baku', naik_baku_pada = now() where id = p_ilmu_id;
    insert into public.ilmu_riwayat (ilmu_id, tahap_lama, tahap_baru, oleh, alasan)
      values (p_ilmu_id, i.tahap, 'baku', p_profile_id, 'mencapai ambang dukungan');
    return 'baku';
  end if;
  return i.tahap;
end;
$$;

create or replace function public.ilmu_gugurkan(p_ilmu_id uuid, p_oleh uuid, p_alasan text, p_pengganti uuid default null) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare i public.ilmu;
begin
  select * into i from public.ilmu where id = p_ilmu_id for update;
  if not found then raise exception 'ilmu tidak ditemukan'; end if;
  if i.tahap = 'arsip' then raise exception 'ilmu sudah diarsipkan'; end if;
  update public.ilmu set tahap = 'arsip', digugurkan_pada = now(), digantikan_oleh = p_pengganti where id = p_ilmu_id;
  insert into public.ilmu_riwayat (ilmu_id, tahap_lama, tahap_baru, oleh, alasan)
    values (p_ilmu_id, i.tahap, 'arsip', p_oleh, coalesce(p_alasan, ''));
end;
$$;
