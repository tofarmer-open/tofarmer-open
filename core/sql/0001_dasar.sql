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
