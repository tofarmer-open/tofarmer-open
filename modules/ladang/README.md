# Modul: Ladang dan tanaman

**Status:** belum dibangun (peta modul yang direncanakan).

Pencatatan tani, katalog tumbuhan, permakultur, pemetaan wilayah, dan kalender tani.

## Tabel yang direncanakan
- `pencatatan_pertanian`
- `tumbuhan_katalog`
- `tumbuhan_foto`
- `tumbuhan_butuh`
- `tumbuhan_usulan`
- `tumbuhan_kurator`
- `permakultur_catatan`
- `permakultur_profil`
- `regional_records`
- `regional_usulan`
- `regional_revisi`
- `regional_konfirmasi`
- `regional_counter`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
