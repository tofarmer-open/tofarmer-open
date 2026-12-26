# Modul: Foto dan media

**Status:** belum dibangun (peta modul yang direncanakan).

Penyimpanan foto lewat penyedia yang dapat dipilih, kuota, migrasi, dan cadangan.

## Tabel yang direncanakan
- `foto_backup_item`
- `foto_backup_log`
- `foto_backup_state`
- `foto_migrasi`
- `foto_migrasi_log`
- `foto_kuota`
- `images`
- `user_avatars`
- `room_covers`
- `tumbuhan_foto`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
