# Modul: Artikel dan warta

**Status:** belum dibangun (peta modul yang direncanakan).

Penulisan artikel Warta, komentar, dan penulis terverifikasi.

## Tabel yang direncanakan
- `artikel`
- `artikel_komentar`
- `penulis_artikel`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
