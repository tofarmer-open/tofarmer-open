# Peta jalan

## Sudah ada (lulus uji lokal; belum diuji pada proyek produksi)
- Skema Core: akun, aksi, Ilmu Baku, dompet dan ledger, keamanan (`core/sql`).
- Fungsi server `vault` (akun, sesi, PIN, profil, kode reset, pengaturan) dan `aksi` (kirim, hapus, komentar, reaksi).
- Klien web minimal: masuk, beranda, kirim aksi, tema terang dan gelap.
- Paket pemasangan tanpa terminal (`dashboard/`, `core/sql/semua.sql`) dan demo GitHub Pages.

## Berikutnya (usulan urutan)
**Core**
1. Uji integrasi pada proyek Supabase sungguhan, dan perbaiki yang ditemukan.
2. Ilmu Baku di sisi server dan halamannya (fungsi `ilmu_dukung` dan `ilmu_gugurkan` sudah ada di SQL).
3. Fungsi baca bersesi, supaya aksi privat dapat dilihat pemiliknya.
4. Dompet dan ledger: fungsi server, halaman transparansi, dan pekerja jangkar hash.
5. Ekspor dan impor data komunitas.
6. Halaman profil, pengaturan, dan reset PIN oleh pengurus.
7. Pembatas laju di gerbang.

**Modul** (satu per satu, dari yang terkecil): artikel, Tube dan video pendek, pasar, ladang dan tanaman, refleksi, notifikasi push, foto dan media, tugas, ekonomi, game desa, AI dan pengetahuan, perkakas pribadi, QR dan kontribusi lapangan, prasasti. Peta tiap modul ada di [../modules](../modules/README.md).

Modul dianggap selesai bila: tabel RLS menyala, penulisan lewat fungsi server bertoken sesi, konfigurasi ke `local/`, pemindai rahasia bersih, dan lolos butir terkait di [CONFORMANCE.md](../CONFORMANCE.md).

## Yang paling membantu saat ini
- Menjalankan [panduan pemasangan](PEMASANGAN_SUPABASE.md) di proyek baru dan melaporkan setiap langkah yang tidak cocok.
- Mengulas keamanan: fungsi SQL, aturan RLS, dan penanganan sesi.
- Aksesibilitas dan terjemahan halaman web.
- Menambah uji, terutama uji integrasi.
