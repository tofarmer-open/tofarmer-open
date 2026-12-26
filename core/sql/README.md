# Skema Core

**Status: draf v0.1.** Diuji pada Postgres 16 dengan peran meniru Supabase: 88 pemeriksaan lulus. Belum dipasang pada proyek Supabase produksi.

## Migrasi (jalankan berurutan)
| Berkas | Isi |
|---|---|
| `0001_dasar.sql` | Ekstensi, hak bawaan (objek baru tertutup untuk browser), pemicu hanya-tambah |
| `0002_akun.sql` | `profiles`, `profil_kontak`, `pin_secrets`, `pin_reset_codes`, `app_settings`, `log_akses` |
| `0003_aksi.sql` | `contributions`, `comments`, `reaksi`, `notifications`, `pesan_warga` |
| `0004_ilmu.sql` | `ilmu`, `ilmu_dukungan`, `ilmu_uji`, `ilmu_riwayat`, `ilmu_draf`; fungsi `ilmu_dukung`, `ilmu_gugurkan` |
| `0005_dompet_ledger_xp.sql` | `dompet`, `ledger`, `ledger_jangkar`, `profil_xp`, `xp_ledger`; fungsi `ledger_catat`, `ledger_buat_jangkar`, `xp_beri` |
| `0006_opsional_wallet_vault.sql` | `wallet_vault` (opsional; mengelola kunci milik anggota memerlukan telaah hukum) |
| `0007_keamanan.sql` | RLS di semua tabel, hak dicabut, view publik, policy baca, `pastikan_rls()` |
| `0008_fungsi_akun.sql` | `akun_daftar` (profil dan PIN dibuat atomik, hanya server) |
| `0009_fungsi_aksi.sql` | `aksi_kirim` (XP hanya bila dikonfigurasi, plafon harian opsional), `aksi_hapus`, `komentar_tambah`, `reaksi_set` |

`semua.sql` adalah gabungan otomatis `0001` sampai `0009` tanpa `0006`, untuk ditempel sekali jalan di SQL Editor (dihasilkan oleh `tools/bangun_dashboard.mjs`; jangan disunting).

## Keputusan desain
- `profiles` ramping dengan id `uuid` (bukan alamat dompet); data modul ada di tabel ekstensi modul.
- XP hanya berubah lewat `xp_beri` (khusus server), dicatat hanya-tambah di `xp_ledger`.
- Ilmu Baku memiliki empat tahap (catatan praktik, rujukan operasional, baku, arsip), dukungan, uji ulang, dan riwayat. Promosi berjalan di server; ambangnya dibaca dari `app_settings` tanpa angka bawaan; pembuat tidak dapat mendukung ilmunya sendiri.
- Satu tabel `reaksi` untuk semua jenis konten; hitungan dijaga trigger.
- Ledger hanya-tambah, dengan `ledger_jangkar` berisi hash yang dapat dihitung ulang siapa pun.
- Rahasia tidak disimpan di tabel; hanya di Secrets platform.

## Aturan yang ditegakkan skema
- RLS menyala di semua tabel; browser hanya mendapat hak baca pada tabel dan view publik yang disebut di `0007`.
- Tidak ada fungsi `SECURITY DEFINER` yang dapat dipanggil `anon` atau `authenticated`, dan semuanya mengunci `search_path`.
- Ledger, XP, dan riwayat ilmu hanya-tambah (pemicu menolak ubah dan hapus).
- Saldo tidak boleh negatif; referensi transaksi tidak boleh ganda.

## Catatan teknis
Hak EXECUTE bawaan fungsi untuk `PUBLIC` hanya bisa dicabut dengan `alter default privileges` tanpa klausa `in schema`. Ini ditangani di `0001` dan diuji.

## Menjalankan uji
```
PGHOST=localhost PGUSER=postgres PGPASSWORD=... python3 core/sql/tests/uji_skema.py
```
Skrip membuat database `uji_core` (menghapus yang lama) lalu memasang semua migrasi. **Jangan diarahkan ke database produksi.** `UJI_SQL=semua` memasang lewat `semua.sql`. Uji ini juga memeriksa bahwa setiap nama tabel, kolom, fungsi, dan parameter RPC yang dipakai kode `repo_supabase.ts` ada di skema.

## Yang belum ada
Tabel modul (ekonomi, tugas, Tube, dan lainnya) dan kebijakan baca untuk tabel yang nanti dibutuhkan halaman publik.
