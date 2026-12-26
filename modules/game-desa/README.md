# Modul: Game desa (Isoteri)

**Status:** belum dibangun (peta modul yang direncanakan).

Simulasi kebun dan desa: klaim petak, tanam, rumah, pembibitan, produksi, dan pasar dalam game.

## Tabel yang direncanakan
- `village_claims`
- `village_farms`
- `village_houses`
- `village_landmark`
- `village_map`
- `village_pembibitan`
- `village_proses_produksi`
- `crop_catalog`
- `bibit_catalog`
- `decor_catalog`
- `house_style_catalog`
- `barang_catalog`
- `proses_produksi_catalog`
- `inventaris_barang`
- `inventaris_bibit`
- `koperasi_harga`
- `pasar_bebas`

## Bergantung pada
- Core: akun dan sesi
- Core: XP (xp_ledger)

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
