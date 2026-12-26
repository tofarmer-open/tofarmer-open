# Modul: Refleksi (pilar 5)

**Status:** belum dibangun (peta modul yang direncanakan).

Jurnal olah rasa, kajian wayang dan wuku, serta alat refleksi.

## Tabel yang direncanakan
- `olahrasa_logs`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
