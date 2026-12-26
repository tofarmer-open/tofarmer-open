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
