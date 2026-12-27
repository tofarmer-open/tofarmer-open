# ToFarmer Open

Infrastruktur digital terbuka untuk komunitas pertanian dan pembelajaran: akun dan sesi yang aman, aksi lima pilar, Ilmu Baku yang dapat ditelusuri, dan ledger yang terbuka. Dirancang agar komunitas lain dapat memasangnya sendiri.

**Status: tahap awal.** Yang sudah ada dan lulus uji lokal: skema database Core (SQL), dua fungsi server (akun dan sesi, serta aksi), dan klien web (beranda, feed, profil, notifikasi, pesan). **Belum diuji pada proyek produksi.** Modul lain baru berupa peta. Ikut menyempurnakan sangat diharapkan; lihat [CONTRIBUTING.md](CONTRIBUTING.md).

## Ide dasar
Tiga lapisan:

| Lapisan | Isi | Letak |
|---|---|---|
| Core | Wajib ada agar boleh berlabel ToFarmer | `core/` |
| Modul | Fitur yang dapat dipasang atau dilepas | `modules/` |
| Lokal | Angka, nama, kebijakan, kunci, dan identitas komunitas | `local/` (konfigurasi, bukan kode) |

Kode terbuka untuk dipelajari, disalin, dan dimodifikasi. **Nama "ToFarmer" diatur terpisah** lewat label dua tingkat ([MEREK.md](MEREK.md)):

| Tingkat | Syarat | Sebutan |
|---|---|---|
| Label penuh | Token TOF sebagai alat hitung, ledger publik, lulus [daftar kesesuaian](CONFORMANCE.md) | "ToFarmer" |
| Perangkat | Memenuhi antarmuka ledger (hanya-tambah, bukti publik, ekspor); satuan lain atau tanpa blockchain | "Dibangun dengan perangkat ToFarmer" |
| Rombak total | Tidak memenuhi syarat | Tidak memakai nama ToFarmer |

## Aturan dasar
1. Tidak ada rahasia di kode (dipindai otomatis: `python3 tools/cek_rahasia.py`).
2. Tidak ada angka kebijakan atau URL proyek di kode; semuanya di `local/`.
3. Nilai ekonomi (XP, saldo) tidak pernah ditulis dari browser.
4. Semua tabel memakai RLS; perubahan penting lewat fungsi server bertoken sesi.

## Struktur
```
core/        skema SQL, fungsi server (vault, aksi), dan rencana komponen Core
web/         klien web: masuk, beranda, kirim aksi (tema terang dan gelap)
dashboard/   bundel Edge Function satu berkas untuk ditempel di Dashboard Supabase (dihasilkan otomatis)
modules/     peta modul yang direncanakan
local/       contoh konfigurasi dan daftar nama rahasia
docs/        arsitektur, keputusan, peta jalan, pemasangan, demo, peta kemampuan
tools/       pemindai rahasia, pembuat paket Dashboard, penyiap demo
```

## Mencoba
- Memasang di Supabase lewat Dashboard, tanpa terminal: [docs/PEMASANGAN_SUPABASE.md](docs/PEMASANGAN_SUPABASE.md)
- Demo di GitHub Pages: [docs/DEMO_GITHUB_PAGES.md](docs/DEMO_GITHUB_PAGES.md)
- Arah ke depan: [docs/PETA_JALAN.md](docs/PETA_JALAN.md) dan [docs/KEPUTUSAN.md](docs/KEPUTUSAN.md)

## Keamanan, lisensi, dan nama
- Melaporkan kerentanan: [SECURITY.md](SECURITY.md) (jangan lewat isu publik).
- Lisensi kode: [GNU General Public License v3.0 only (GPL-3.0-only)](LICENSE). Aturan penggunaan nama: [MEREK.md](MEREK.md).
