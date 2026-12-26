# Modul: Pasar

**Status:** belum dibangun (peta modul yang direncanakan).

Etalase kurasi tautan Shopee dan penjualan langsung petani lewat WhatsApp.

## Tabel yang direncanakan
- `tof_pasar_produk`
- `tof_pasar_toko`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
