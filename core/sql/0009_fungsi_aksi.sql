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
