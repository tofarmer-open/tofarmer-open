# Fungsi Core

- [`vault/`](vault/README.md): akun, sesi, PIN, profil, kode reset, pengaturan. Logika lulus 22 uji; penghubung Supabase belum diuji pada proyek sungguhan.
- [`aksi/`](aksi/logic.ts): kirim aksi, hapus, komentar, reaksi, dan pesan warga (`pesan_daftar`, `pesan_kirim`, `pesan_dibaca`), serta Sumbang Ilmu (`draf_baca`, `draf_simpan`, `draf_hapus`, `ilmu_ajukan`, `ilmu_dukung`), serta `ubah` (edit postingan sendiri), `komentar_ubah` (edit komentar sendiri) dan `gambar_url` (unggah foto postingan). Fungsi `vault` juga melayani ubah profil, ganti PIN, dan `avatar_unggah`. Fungsi SQL-nya (`core/sql/0009`) diuji di Postgres; logika lulus 8 uji; penghubung Supabase belum diuji pada proyek sungguhan.
- `_bersama/`: pembantu HTTP (CORS, batas badan, peta status) dan pemilih kunci server, 9 uji.
- `../../dashboard/`: bundel satu berkas per fungsi untuk ditempel di editor Dashboard; dihasilkan otomatis oleh `tools/bangun_dashboard.mjs`, diuji dengan Deno dan klien Supabase tiruan (`tools/uji_bundel.mjs`).
- Belum ada: aksi dompet dan ledger, edit posting, dan Ilmu Baku di sisi server. Lihat [../../docs/PETA_JALAN.md](../../docs/PETA_JALAN.md).
