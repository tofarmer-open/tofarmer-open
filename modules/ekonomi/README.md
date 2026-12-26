# Modul: Ekonomi komunitas

**Status:** belum dibangun (peta modul yang direncanakan).

Top-up, penarikan, pinjaman, dividen, kantong hadiah, dan pencairan XP ke token.

## Tabel yang direncanakan
- `topup_requests`
- `topup_batch`
- `topup_log`
- `tarik_requests`
- `pinjaman`
- `pinjaman_cicilan`
- `dividen_periode`
- `dividen_item`
- `dividen_persetujuan`
- `kantong_hadiah`
- `transaksi_pencairan`

## Bergantung pada
- Core: akun dan sesi
- Core: dompet dan ledger

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
