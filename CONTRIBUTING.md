# Berkontribusi

Terima kasih sudah ikut. Proyek ini tahap awal, jadi masukan sekecil apa pun berarti: menjalankan panduan pemasangan lalu melaporkan yang tidak cocok, memperbaiki dokumen, menambah uji, atau membangun modul.

## Cara mulai
1. Baca [README.md](README.md), [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md), dan [CONFORMANCE.md](CONFORMANCE.md).
2. Cari yang bisa dikerjakan di [docs/PETA_JALAN.md](docs/PETA_JALAN.md) atau di isu terbuka. Untuk perubahan besar, buka isu dulu supaya arahnya disepakati.
3. Fork, buat cabang, ubah, jalankan uji, ajukan pull request.

## Menjalankan uji
```
node --test core/functions/vault/tests/vault.test.ts       # Node 22 atau lebih baru
node --test core/functions/aksi/tests/aksi.test.ts
node --test core/functions/_bersama/http.test.ts
node --test core/functions/_bersama/env.test.ts
(cd web && npm install && npm test)
(cd tools && npm install && npm run bangun && npm run uji-bundel)
python3 tools/uji_siapkan_demo.py
python3 tools/cek_rahasia.py .
python3 core/sql/tests/uji_skema.py                        # butuh Postgres lokal; JANGAN diarahkan ke database produksi
```
Berkas `dashboard/*` dan `core/sql/semua.sql` dihasilkan otomatis; ubah sumbernya di `core/`, lalu jalankan `npm run bangun` di `tools/`.

## Aturan perubahan
- Satu perubahan, satu tujuan. Jelaskan pilar dan modul yang disentuh.
- Tanpa rahasia dan tanpa angka kebijakan atau alamat proyek di kode (angka masuk `local/`).
- Penulisan data selalu lewat fungsi server bertoken sesi; halaman tidak menulis ke tabel.
- Tabel baru: RLS menyala, hak browser hanya untuk yang memang publik, fungsi `SECURITY DEFINER` mengunci `search_path`. Tambahkan uji di `core/sql/tests/uji_skema.py`.
- Teks tampilan dari pengguna masuk sebagai teks, tidak pernah HTML.
- Tulis jujur apa yang sudah dan belum diuji di deskripsi pull request.

Tata perilaku: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Kerentanan: [SECURITY.md](SECURITY.md).
