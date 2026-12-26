# Arsitektur

## Tiga tes untuk memilah
1. Kalau dihapus, apakah salah satu dari lima pilar kehilangan wujudnya? Jika ya, **Core**.
2. Apakah hanya dipakai satu fitur tertentu? Jika ya, **Modul**.
3. Apakah berupa angka, nama, atau kebijakan yang bisa beda antarkomunitas? Jika ya, **Lokal**.

## Prinsip desain untuk repo baru
1. `profiles` ramping (identitas saja); tiap modul punya tabel ekstensi sendiri.
2. XP dan saldo hanya berubah lewat fungsi server atau trigger berhak pemilik, dicatat hanya-tambah (`xp_ledger`).
3. Semua tabel RLS menyala; tabel yang dibaca publik mendapat policy baca eksplisit.
4. Satu pola otentikasi fungsi: token sesi bertanda tangan (`v1.<kedaluwarsa>.<HMAC>`), bukan id pengguna dari isi permintaan dan bukan hash PIN.
5. Kunci asing yang konsisten (`profile_id` menaut ke `profiles`).
6. Konfigurasi terpusat; tidak ada URL, kunci, atau angka kebijakan di kode halaman.
7. Penyimpanan media dan penyedia AI lewat antarmuka; komunitas memilih penyedianya.
8. Satu skema dasar yang bisa dipasang dari nol, dibuat dari `pg_dump` yang dibersihkan menjadi migrasi bertingkat.

## Antarmuka ledger (syarat tingkat Perangkat)
- Catatan hanya-tambah; koreksi berupa catatan baru.
- Halaman transparansi publik.
- Jangkar hash berkala ke blockchain publik (usulan).
- Anggota dapat mengunduh catatannya; komunitas dapat mengekspor seluruh ledger.

## Ekstensi dan infrastruktur yang dibutuhkan
Ekstensi Postgres: `vector`, `pg_cron`, `pg_net`, `pgcrypto`, `uuid-ossp`, `supabase_vault`. Layanan luar yang diketahui ada di [KEMAMPUAN.md](KEMAMPUAN.md).
