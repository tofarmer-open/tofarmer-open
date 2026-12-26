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
