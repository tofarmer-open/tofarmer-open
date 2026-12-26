# Modul: Prasasti

**Status:** belum dibangun (peta modul yang direncanakan).

Pelestarian pengetahuan ke blockchain. Tanpa tabel database.

## Tabel yang direncanakan
- (tidak ada)

## Bergantung pada
- Core: dompet dan ledger

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
