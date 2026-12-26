# Modul: Notifikasi push

**Status:** belum dibangun (peta modul yang direncanakan).

Web Push untuk anggota dan pengurus, termasuk pengingat terjadwal.

## Tabel yang direncanakan
- `push_subscriptions`
- `push_pengurus`
- `push_menunggu`
- `push_throttle`
- `push_pengingat_log`

## Bergantung pada
- Core: notifikasi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
