# Modul: Obrolan dan forum

**Status:** belum dibangun (peta modul yang direncanakan).

Ruang obrolan, kanal, dan pesan grup.

## Tabel yang direncanakan
- `lounge_messages`
- `lounge_rooms`
- `lounge_channels`
- `group_messages`
- `web_chat`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
