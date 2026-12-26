# Modul: QR dan kontribusi lapangan

**Status:** belum dibangun (peta modul yang direncanakan).

Catatan QR yang bisa dibuka dan tugas lokasi berhadiah (GPS dan foto).

## Tabel yang direncanakan
- `qr_logs`
- `qr_secrets`
- `qr_unlocks`
- `tof_contribution_points`
- `tof_contribution_claims`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
