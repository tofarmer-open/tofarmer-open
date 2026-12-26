-- Core 0006 (OPSIONAL): titipan frasa pemulihan anggota, terenkripsi di server.
-- Pasang hanya bila komunitas memilih mengelola kunci milik anggota. Itu memerlukan telaah hukum
-- dan pencatatan di docs/KEMAMPUAN.md. Kunci induk berada di Secrets platform, bukan di database.

create table public.wallet_vault (
  profile_id    uuid primary key references public.profiles(id) on delete cascade,
  ciphertext    text not null,
  iv            text not null,
  ver           integer not null default 1,
  reset_pending boolean not null default false,
  dibuat        timestamptz not null default now(),
  diubah        timestamptz not null default now()
);
