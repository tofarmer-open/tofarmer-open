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
