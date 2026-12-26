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
