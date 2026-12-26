# Modul: Perkakas keuangan dan trading pribadi

**Status:** belum dibangun (peta modul yang direncanakan).

Pelacak target, kalkulator, daftar periksa, dan konverter laporan untuk keuangan pribadi.

## Tabel yang direncanakan
- `tracker_logs`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
