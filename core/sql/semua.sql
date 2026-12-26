-- DIHASILKAN OTOMATIS dari core/sql/0001..0009 (tanpa 0006 opsional) oleh tools/bangun_dashboard.mjs. Jangan disunting di sini.
-- Tempel seluruhnya di SQL Editor Supabase dan jalankan sekali pada proyek KOSONG.
-- 0006 (titipan frasa dompet) sengaja tidak termasuk: pasang hanya bila komunitas memilih mengelola kunci anggota.

-- ===== 0001_dasar.sql =====
-- Core 0001: dasar. Ekstensi, hak bawaan, dan fungsi pembantu.
-- Skema ini DRAF dari data audit database ToFarmer (6 Desember 2026); belum dicocokkan dengan pg_dump.

create extension if not exists pgcrypto;

-- Objek baru tidak otomatis terbuka untuk browser (anon, authenticated). Hak diberikan eksplisit di 0007.
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
-- Fungsi: hak EXECUTE bawaan untuk PUBLIC hanya bisa dicabut tanpa klausa "in schema". Anon dan authenticated dicabut per schema.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- Pemicu umum untuk tabel hanya-tambah.
create or replace function public.fn_tolak_ubah() returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'tabel % hanya-tambah; koreksi dicatat sebagai baris baru', tg_table_name
    using errcode = '42501';
end;
$$;

-- ===== 0002_akun.sql =====
-- Core 0002: akun dan sesi.
-- Sesi berupa token bertanda tangan yang diperiksa di Edge Function; tidak ada rahasia yang disimpan di tabel.

create table public.profiles (
  id        uuid primary key default gen_random_uuid(),   -- bukan alamat dompet, agar paket tidak terikat blockchain
  username  text not null,
  role      text not null default 'anggota' check (role in ('anggota', 'pengurus', 'admin')),
  bio       text not null default '',
  avatar_url text,
  dibuat    timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_.-]{3,32}$')
);
create unique index profiles_username_uniq on public.profiles (lower(username));
comment on table public.profiles is 'Identitas ramping. Data modul (game, wayang, saldo) ada di tabel ekstensi modul masing-masing.';

create table public.profil_kontak (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  email      text,
  no_hp      text,
  diubah     timestamptz not null default now()
);

create table public.pin_secrets (
  profile_id   uuid primary key references public.profiles(id) on delete cascade,
  algo         text not null,
  salt         text,
  pin_hash     text not null,
  fails        integer not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);

create table public.pin_reset_codes (
  profile_id       uuid primary key references public.profiles(id) on delete cascade,
  kode_hash        text not null,
  kedaluwarsa_pada timestamptz not null,
  fails            integer not null default 0,
  dibuat_oleh      uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now()
);

create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
comment on table public.app_settings is 'Konfigurasi Lokal (ambang, kebijakan, akun khusus). Tidak ada nilai bawaan di repo.';

create table public.log_akses (
  id         bigint generated always as identity primary key,
  profile_id uuid references public.profiles(id) on delete set null,
  aksi       text not null,
  ok         boolean not null,
  at         timestamptz not null default now()
);
create index log_akses_profil on public.log_akses (profile_id, at desc);

-- ===== 0003_aksi.sql =====
-- Core 0003: aksi lima pilar dan interaksi.

create table public.contributions (
  id               bigint generated always as identity primary key,
  profile_id       uuid not null references public.profiles(id) on delete cascade,
  pilar_aksi       smallint not null check (pilar_aksi between 1 and 5),
  judul_aksi       text not null,
  deskripsi_proses text not null default '',
  media_url        text,
  is_private       boolean not null default false,
  sruput_count     integer not null default 0,   -- dijaga trigger, tidak ditulis klien
  cangkul_count    integer not null default 0,
  dibuat           timestamptz not null default now()
);
create index contributions_profil on public.contributions (profile_id, dibuat desc);

create table public.comments (
  id              bigint generated always as identity primary key,
  contribution_id bigint not null references public.contributions(id) on delete cascade,
  profile_id      uuid not null references public.profiles(id) on delete cascade,
  isi             text not null,
  dibuat          timestamptz not null default now()
);
create index comments_kontribusi on public.comments (contribution_id, dibuat);

-- Satu tabel reaksi untuk semua jenis konten. konten_id bertipe teks agar modul (artikel, video) bisa memakai kunci sendiri.
create table public.reaksi (
  id         bigint generated always as identity primary key,
  jenis      text not null check (jenis in ('aksi', 'artikel', 'video', 'tube')),
  konten_id  text not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tipe       text not null check (tipe in ('sruput', 'cangkul')),
  dibuat     timestamptz not null default now(),
  unique (jenis, konten_id, profile_id)
);

create or replace function public.fn_hitung_reaksi_aksi() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare r public.reaksi;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if r.jenis <> 'aksi' then return null; end if;
  update public.contributions c set
    sruput_count  = (select count(*) from public.reaksi x where x.jenis = 'aksi' and x.konten_id = r.konten_id and x.tipe = 'sruput'),
    cangkul_count = (select count(*) from public.reaksi x where x.jenis = 'aksi' and x.konten_id = r.konten_id and x.tipe = 'cangkul')
  where c.id::text = r.konten_id;
  return null;
end;
$$;
create trigger trg_reaksi_hitung after insert or update of tipe or delete on public.reaksi
  for each row execute function public.fn_hitung_reaksi_aksi();

create table public.notifications (
  id           bigint generated always as identity primary key,
  profile_id   uuid not null references public.profiles(id) on delete cascade,
  pengirim_id  uuid references public.profiles(id) on delete set null,
  tipe         text not null,
  pesan        text not null,
  terkait_id   text,
  sudah_dibaca boolean not null default false,
  dibuat       timestamptz not null default now()
);
create index notifications_penerima on public.notifications (profile_id, dibuat desc);

create table public.pesan_warga (
  id           uuid primary key default gen_random_uuid(),
  pengirim_id  uuid not null references public.profiles(id) on delete cascade,
  penerima_id  uuid not null references public.profiles(id) on delete cascade,
  isi_pesan    text not null,
  link_aksi    text,
  label_aksi   text,
  sudah_dibaca boolean not null default false,
  dibuat       timestamptz not null default now()
);
create index pesan_warga_penerima on public.pesan_warga (penerima_id, dibuat desc);

-- ===== 0004_ilmu.sql =====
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

-- ===== 0005_dompet_ledger_xp.sql =====
-- Core 0005: dompet, ledger hanya-tambah, jangkar hash, dan catatan XP.

create table public.dompet (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  jenis      text not null check (jenis in ('internal', 'algorand')),
  alamat     text unique,
  dibuat     timestamptz not null default now()
);

create table public.ledger (
  id            bigint generated always as identity primary key,
  profile_id    uuid not null references public.profiles(id) on delete restrict,
  jenis         text not null,
  jumlah        bigint not null check (jumlah <> 0),
  satuan        text not null,
  saldo_sesudah bigint not null check (saldo_sesudah >= 0),
  ref           text,
  catatan       text,
  dibuat        timestamptz not null default now()
);
create unique index ledger_ref_uniq on public.ledger (satuan, ref) where ref is not null;
create index ledger_profil on public.ledger (profile_id, satuan, id desc);
create trigger trg_ledger_hanya_tambah before update or delete on public.ledger
  for each row execute function public.fn_tolak_ubah();

create or replace function public.ledger_catat(p_profile_id uuid, p_jenis text, p_jumlah bigint, p_satuan text,
                                               p_ref text default null, p_catatan text default null) returns bigint
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare saldo bigint; baru bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_profile_id::text || '|' || p_satuan, 0));
  select saldo_sesudah into saldo from public.ledger
    where profile_id = p_profile_id and satuan = p_satuan order by id desc limit 1;
  insert into public.ledger (profile_id, jenis, jumlah, satuan, saldo_sesudah, ref, catatan)
    values (p_profile_id, p_jenis, p_jumlah, p_satuan, coalesce(saldo, 0) + p_jumlah, p_ref, p_catatan)
    returning id into baru;
  return baru;
end;
$$;

create table public.ledger_jangkar (
  id        bigint generated always as identity primary key,
  dari_id   bigint not null,
  sampai_id bigint not null check (sampai_id >= dari_id),
  hash      text not null,
  txid      text,
  dibuat    timestamptz not null default now()
);
create or replace function public.fn_jangkar_jaga() returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then raise exception 'ledger_jangkar tidak boleh dihapus' using errcode = '42501'; end if;
  if old.txid is null and new.txid is not null
     and new.id = old.id and new.dari_id = old.dari_id and new.sampai_id = old.sampai_id
     and new.hash = old.hash and new.dibuat = old.dibuat then
    return new;
  end if;
  raise exception 'ledger_jangkar hanya boleh diisi txid satu kali' using errcode = '42501';
end;
$$;
create trigger trg_jangkar_jaga before update or delete on public.ledger_jangkar
  for each row execute function public.fn_jangkar_jaga();

-- Hash dapat dihitung ulang siapa pun dari catatan yang sama.
create or replace function public.ledger_hash(p_dari bigint, p_sampai bigint) returns text
language sql stable
set search_path = public, extensions, pg_temp
as $$
  select encode(digest(coalesce(string_agg(
           concat_ws('|', id, profile_id, jenis, jumlah, satuan, saldo_sesudah, coalesce(ref, ''), extract(epoch from dibuat)::text),
           E'\n' order by id), ''), 'sha256'), 'hex')
  from public.ledger where id between p_dari and p_sampai;
$$;

create or replace function public.ledger_buat_jangkar() returns bigint
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare dari bigint; sampai bigint; baru bigint;
begin
  select coalesce(max(sampai_id), 0) + 1 into dari from public.ledger_jangkar;
  select max(id) into sampai from public.ledger;
  if sampai is null or sampai < dari then raise exception 'tidak ada catatan baru untuk dijangkar'; end if;
  insert into public.ledger_jangkar (dari_id, sampai_id, hash)
    values (dari, sampai, public.ledger_hash(dari, sampai)) returning id into baru;
  return baru;
end;
$$;

create or replace function public.ledger_catat_txid(p_id bigint, p_txid text) returns void
language sql security definer
set search_path = public, pg_temp
as $$ update public.ledger_jangkar set txid = p_txid where id = p_id and txid is null; $$;

create table public.profil_xp (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  xp         bigint not null default 0 check (xp >= 0),
  diubah     timestamptz not null default now()
);

create table public.xp_ledger (
  id            bigint generated always as identity primary key,
  profile_id    uuid not null references public.profiles(id) on delete restrict,
  jumlah        integer not null check (jumlah <> 0),
  alasan        text not null,
  saldo_sesudah bigint not null check (saldo_sesudah >= 0),
  dibuat        timestamptz not null default now()
);
create index xp_ledger_profil on public.xp_ledger (profile_id, id desc);
create trigger trg_xp_ledger_hanya_tambah before update or delete on public.xp_ledger
  for each row execute function public.fn_tolak_ubah();

-- Satu-satunya jalan mengubah XP. Hanya server (service_role) yang dapat memanggilnya.
create or replace function public.xp_beri(p_profile_id uuid, p_jumlah integer, p_alasan text) returns bigint
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare baru bigint;
begin
  insert into public.profil_xp (profile_id) values (p_profile_id) on conflict do nothing;
  update public.profil_xp set xp = xp + p_jumlah, diubah = now()
    where profile_id = p_profile_id returning xp into baru;
  insert into public.xp_ledger (profile_id, jumlah, alasan, saldo_sesudah)
    values (p_profile_id, p_jumlah, p_alasan, baru);
  return baru;
end;
$$;

-- ===== 0007_keamanan.sql =====
-- Core 0007: keamanan. RLS menyala di semua tabel, hak browser dicabut, lalu dibuka seperlunya.
-- Penulisan hanya lewat service_role (Edge Function bertoken sesi) atau fungsi server.

do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- View publik dengan kolom terbatas. Dijalankan dengan hak pemilik (sengaja), jadi kolom yang dibuka dipilih eksplisit.
create view public.profil_publik as
  select id, username, bio, avatar_url, dibuat from public.profiles;

create view public.transparansi_saldo as
  select p.username, l.satuan, sum(l.jumlah)::bigint as saldo
  from public.ledger l
  join public.profiles p on p.id = l.profile_id
  where not exists (
    select 1 from public.app_settings s
    where s.key = 'akun_khusus'
      and (s.value -> 'dikecualikan_dari_transparansi') ? p.id::text
  )
  group by p.username, l.satuan;

grant select on public.profil_publik, public.transparansi_saldo to anon, authenticated;

-- Tabel yang dibaca publik (hanya SELECT; tanpa policy tulis).
create policy contributions_baca_publik on public.contributions for select to anon, authenticated using (not is_private);
create policy comments_baca_publik      on public.comments      for select to anon, authenticated using (true);
create policy reaksi_baca_publik        on public.reaksi        for select to anon, authenticated using (true);
create policy ilmu_baca_publik          on public.ilmu          for select to anon, authenticated using (true);
create policy ilmu_dukungan_baca_publik on public.ilmu_dukungan for select to anon, authenticated using (true);
create policy ilmu_uji_baca_publik      on public.ilmu_uji      for select to anon, authenticated using (true);
create policy ilmu_riwayat_baca_publik  on public.ilmu_riwayat  for select to anon, authenticated using (true);
create policy ledger_jangkar_baca_publik on public.ledger_jangkar for select to anon, authenticated using (true);
grant select on public.contributions, public.comments, public.reaksi, public.ilmu, public.ilmu_dukungan,
                public.ilmu_uji, public.ilmu_riwayat, public.ledger_jangkar to anon, authenticated;

-- Tabel lain (akun, PIN, kontak, notifikasi, pesan, ledger, XP, dompet, konfigurasi) tertutup untuk browser:
-- RLS menyala tanpa policy dan tanpa hak tabel. Hanya server yang mengakses.

-- Modul baru wajib memanggil ini setelah membuat tabel, atau menyalakan RLS sendiri.
create or replace function public.pastikan_rls() returns integer
language plpgsql
as $$
declare r record; n integer := 0;
begin
  for r in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity loop
    execute format('alter table public.%I enable row level security', r.relname);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ===== 0008_fungsi_akun.sql =====
-- Core 0008: fungsi akun yang dipanggil Edge Function `vault` (hanya server).

-- Pendaftaran atomik: profil dan PIN dibuat bersama atau tidak sama sekali.
-- Nama pengguna ganda (tanpa membedakan huruf besar kecil) ditolak oleh indeks unik.
create or replace function public.akun_daftar(p_username text, p_algo text, p_salt text, p_pin_hash text) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare p public.profiles;
begin
  insert into public.profiles (username) values (p_username) returning * into p;
  insert into public.pin_secrets (profile_id, algo, salt, pin_hash) values (p.id, p_algo, p_salt, p_pin_hash);
  return jsonb_build_object('id', p.id, 'username', p.username, 'role', p.role,
                            'bio', p.bio, 'avatar_url', p.avatar_url, 'dibuat', p.dibuat);
end;
$$;

revoke execute on function public.akun_daftar(text, text, text, text) from public, anon, authenticated;

-- ===== 0009_fungsi_aksi.sql =====
-- Core 0009: fungsi server untuk aksi, komentar, dan reaksi. Dipanggil Edge Function `aksi` setelah sesi terbukti.
-- Halaman tidak pernah menulis langsung ke tabel; semua penulisan lewat fungsi ini.

-- Kirim aksi. XP diberikan hanya bila dikonfigurasi di app_settings (tanpa nilai bawaan):
--   poin_dan_pangkat = {"xp_per_aksi": {"1": n, ..., "5": n}, "maks_xp_aksi_per_hari": n (opsional)}
-- Aksi privat tidak memberi XP. Seluruhnya satu transaksi: aksi dan XP tercatat bersama atau tidak sama sekali.
create or replace function public.aksi_kirim(p_profile_id uuid, p_pilar smallint, p_judul text, p_deskripsi text,
                                             p_media text, p_privat boolean) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare c public.contributions; xp integer := 0; poin integer; plafon integer; terpakai bigint;
begin
  insert into public.contributions (profile_id, pilar_aksi, judul_aksi, deskripsi_proses, media_url, is_private)
    values (p_profile_id, p_pilar, p_judul, coalesce(p_deskripsi, ''), p_media, coalesce(p_privat, false))
    returning * into c;

  if not c.is_private then
    select (value #>> array['xp_per_aksi', p_pilar::text])::integer,
           (value ->> 'maks_xp_aksi_per_hari')::integer
      into poin, plafon
      from public.app_settings where key = 'poin_dan_pangkat';
    if poin is not null and poin > 0 then
      if plafon is not null then
        select coalesce(sum(jumlah), 0) into terpakai from public.xp_ledger
          where profile_id = p_profile_id and alasan like 'aksi:%'
            and dibuat >= (date_trunc('day', now() at time zone 'utc') at time zone 'utc');
        poin := greatest(0, least(poin, plafon - terpakai));
      end if;
      if poin > 0 then
        perform public.xp_beri(p_profile_id, poin, 'aksi:' || c.id);
        xp := poin;
      end if;
    end if;
  end if;

  return jsonb_build_object('id', c.id, 'profile_id', c.profile_id, 'pilar_aksi', c.pilar_aksi,
                            'judul_aksi', c.judul_aksi, 'is_private', c.is_private, 'dibuat', c.dibuat, 'xp_diberi', xp);
end;
$$;

-- Hapus aksi: pemilik atau admin. XP yang sudah diberikan tidak ditarik (ledger hanya-tambah).
create or replace function public.aksi_hapus(p_profile_id uuid, p_id bigint) returns boolean
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare r text; n integer;
begin
  select role into r from public.profiles where id = p_profile_id;
  if r is null then return false; end if;
  delete from public.contributions where id = p_id and (profile_id = p_profile_id or r = 'admin');
  get diagnostics n = row_count;
  if n > 0 then delete from public.reaksi where jenis = 'aksi' and konten_id = p_id::text; end if;
  return n > 0;
end;
$$;

-- Komentar. Aksi privat hanya dapat dikomentari pemiliknya. Pemilik aksi diberi notifikasi (kecuali komentar sendiri).
create or replace function public.komentar_tambah(p_profile_id uuid, p_contribution_id bigint, p_isi text) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare c public.contributions; k public.comments;
begin
  select * into c from public.contributions where id = p_contribution_id;
  if not found or (c.is_private and c.profile_id <> p_profile_id) then
    raise exception 'aksi tidak ditemukan';
  end if;
  insert into public.comments (contribution_id, profile_id, isi) values (p_contribution_id, p_profile_id, p_isi)
    returning * into k;
  if c.profile_id <> p_profile_id then
    insert into public.notifications (profile_id, pengirim_id, tipe, pesan, terkait_id)
      values (c.profile_id, p_profile_id, 'komentar', left(p_isi, 140), p_contribution_id::text);
  end if;
  return jsonb_build_object('id', k.id, 'contribution_id', k.contribution_id, 'profile_id', k.profile_id,
                            'isi', k.isi, 'dibuat', k.dibuat);
end;
$$;

-- Reaksi: satu per pengguna per konten. Reaksi yang sama menghapus, tipe lain menggantikan.
-- Mengembalikan 'dibuat', 'diganti', atau 'dihapus'.
create or replace function public.reaksi_set(p_profile_id uuid, p_jenis text, p_konten_id text, p_tipe text) returns text
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare c public.contributions; ada public.reaksi;
begin
  if p_jenis = 'aksi' then
    select * into c from public.contributions where id::text = p_konten_id;
    if not found or (c.is_private and c.profile_id <> p_profile_id) then
      raise exception 'aksi tidak ditemukan';
    end if;
  end if;
  select * into ada from public.reaksi where jenis = p_jenis and konten_id = p_konten_id and profile_id = p_profile_id;
  if found then
    if ada.tipe = p_tipe then
      delete from public.reaksi where id = ada.id;
      return 'dihapus';
    end if;
    update public.reaksi set tipe = p_tipe where id = ada.id;
    return 'diganti';
  end if;
  insert into public.reaksi (jenis, konten_id, profile_id, tipe) values (p_jenis, p_konten_id, p_profile_id, p_tipe);
  return 'dibuat';
end;
$$;

revoke execute on function public.aksi_kirim(uuid, smallint, text, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.aksi_hapus(uuid, bigint) from public, anon, authenticated;
revoke execute on function public.komentar_tambah(uuid, bigint, text) from public, anon, authenticated;
revoke execute on function public.reaksi_set(uuid, text, text, text) from public, anon, authenticated;
