# Core

Bagian yang wajib ada pada setiap instalasi berlabel ToFarmer.

| Komponen | Isi | Status |
|---|---|---|
| Akun dan sesi | `profiles` (ramping), `pin_secrets`, `pin_reset_codes`, `app_settings`, `profil_kontak`, `log_akses`; fungsi `vault` | Skema dan fungsi selesai, lulus uji lokal |
| Aksi lima pilar | `contributions` (`pilar_aksi` 1 sampai 5), `reaksi`, `comments`, `notifications`, `pesan_warga`; fungsi `aksi` | Skema dan fungsi selesai, lulus uji lokal |
| Alur Ilmu Baku | `ilmu`, `ilmu_dukungan`, `ilmu_uji`, `ilmu_riwayat`, `ilmu_draf` | Skema dan fungsi SQL selesai; fungsi server dan halaman belum |
| Dompet dan ledger | `dompet`, `ledger`, `ledger_jangkar`, `profil_xp`, `xp_ledger` | Skema selesai; fungsi server dan halaman belum |
| Keterbukaan hasil | view `transparansi_saldo` | View selesai; halaman belum |
| Ekspor data | Ekspor anggota, aksi, dan ilmu | Belum ada |
| Identitas visual | Tema Menoreh Twilight Agritech, terang dan gelap | Ada di `web/css/tema.css` |

Aturan Core: promosi status ilmu berjalan di server dan ambang suaranya konfigurasi Lokal; nilai ekonomi hanya berubah lewat fungsi server atau trigger berhak pemilik.

Skema: [sql/README.md](sql/README.md). Fungsi server: [functions/README.md](functions/README.md).
