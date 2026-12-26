# Modul: Tube dan video pendek

**Status:** belum dibangun (peta modul yang direncanakan).

Ruang video ala YouTube (tautan) dan video pendek dengan batas jumlah.

## Tabel yang direncanakan
- `tof_yt_channels`
- `tof_yt_videos`
- `tof_yt_komentar`
- `tof_yt_reaksi`
- `tof_yt_blokir`
- `video_pendek`
- `video_komentar`
- `video_feed_atur`

## Bergantung pada
- Core: akun dan sesi

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
