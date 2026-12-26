# Daftar kesesuaian "Kompatibel ToFarmer"

Sepuluh butir yang dapat diperiksa siapa pun. Butir 1 sampai 10 berlaku untuk tingkat **Perangkat**. Label penuh menambah syarat: memakai token TOF sebagai alat hitung dan mencatat transaksi di ledger publik.

| # | Butir | Cara memeriksa |
|---|---|---|
| 1 | Lima pilar tersedia | Tiap pilar punya minimal satu ruang di Core atau modul; `contributions.pilar_aksi` menerima 1 sampai 5. |
| 2 | Alur Ilmu Baku menyimpan jejak, mendukung uji ulang dan status gugur; promosi berjalan di server | Tinjau kode dan tabel riwayat (`ilmu_riwayat`). |
| 3 | Status ilmu dan nilai ekonomi tidak dapat diubah langsung dari browser | Jalankan sebagai role anon dan harus ditolak (lihat di bawah). |
| 4 | Dompet dan ledger terbuka | Halaman transparansi publik ada; antarmuka ledger terpenuhi (`ledger`, `ledger_jangkar`). |
| 5 | Hasil pengelolaan dilaporkan terbuka, termasuk hasil negatif | Laporan berkala yang dapat dibaca publik. |
| 6 | Data komunitas dapat diekspor | Ada ekspor anggota, aksi, dan ilmu. |
| 7 | Perubahan penting berjalan di server dengan token sesi; semua tabel RLS menyala | Dua pemeriksaan SQL di bawah, keduanya harus `0`. |
| 8 | Konfigurasi terpusat | `grep -rn "supabase.co" --include=*.html --include=*.js .` tidak menemukan apa pun di luar `local/` dan `config.js`. |
| 9 | Peta kemampuan dan ketergantungan dipublikasikan | `docs/KEMAMPUAN.md` terisi. |
| 10 | Tidak ada rahasia di kode | `python3 tools/cek_rahasia.py` keluar dengan kode 0. |

Skema Core menegakkan butir 3, 4 (antarmuka ledger), dan 7 dan diuji otomatis: `python3 core/sql/tests/uji_skema.py`.

## Uji butir 3 (aman, dibatalkan otomatis)
Jalankan satu blok per eksekusi di SQL Editor. Hasilnya harus galat `permission denied`.
```sql
begin;
  set local role anon;
  update public.profil_xp set xp = xp + 1;
rollback;
```

## Pemeriksaan butir 7
```sql
-- tabel tanpa RLS (harus 0)
select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

-- fungsi SECURITY DEFINER yang dapat dipanggil browser (harus 0)
select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
  and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'));
```
