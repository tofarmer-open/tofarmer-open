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
