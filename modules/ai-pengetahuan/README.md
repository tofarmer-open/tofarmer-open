# Modul: AI dan pengetahuan (RAG)

**Status:** belum dibangun (peta modul yang direncanakan).

Asisten AI, memori percakapan, dan pencarian pengetahuan berbasis vektor.

## Tabel yang direncanakan
- `ai_chat_history`
- `knowledge_base`
- `kb_ilmu_baku`
- `user_cognitive_maps`
- `mbah_eko_kurasi`
- `mbah_eko_giliran`

## Bergantung pada
- Core: akun dan sesi
- Ekstensi Postgres: vector

## Syarat sebelum modul dianggap selesai
- Semua tabel RLS menyala; penulisan lewat fungsi server bertoken sesi.
- Tidak ada angka kebijakan, URL proyek, atau rahasia di kode (angka ke `local/config`).
- `python3 tools/cek_rahasia.py` bersih.
