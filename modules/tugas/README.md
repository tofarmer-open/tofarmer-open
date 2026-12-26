# Modul: Tugas wajib

**Status:** belum dibangun (peta modul yang direncanakan).

Tugas bulanan dan kegiatan yang menjadi syarat dividen, dengan klaim dan kehadiran.

## Tabel yang direncanakan
- `tugas_definisi`
- `tugas_catatan`
- `tugas_klaim`
- `tugas_kegiatan`
- `tugas_kehadiran`
- `tugas_imbalan_xp`

## Bergantung pada
- Core: akun dan sesi
- Modul ekonomi (syarat dividen)

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
