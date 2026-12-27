# Demo di GitHub Pages

Cara menguji halaman web seperti situs sungguhan (alamat `https://...github.io/...`), tanpa server sendiri. **Status:** skrip penyiap dan berkas yang dihasilkannya diuji di lingkungan penyusun; urutan di GitHub dan Supabase di bawah belum dicoba langsung, jadi label menu bisa sedikit berbeda.

## Mengapa repo terpisah
Pada paket gratis GitHub untuk organisasi, Pages hanya tersedia untuk repositori **publik**. Repo `tofarmer-open` tetap private. Demo dipublikasikan dari repo kecil `tofarmer-open-demo` yang hanya berisi berkas halaman web statis. Semua yang dipasang di Pages bisa dilihat siapa saja, jadi folder demo sengaja hanya memuat halaman dan `config.js` berisi nilai **publik** (alamat proyek dan kunci publishable). Skrip penyiap menolak kunci secret dan `service_role`.

## Langkah
1. **Siapkan folder demo** (dari folder `tofarmer-open`). Ganti `REF` dengan kode proyek Supabase-mu dan `sb_publishable_...` dengan kunci publishable (Project Settings, API Keys):
   ```
   python3 tools/siapkan_demo.py --url https://REF.supabase.co --kunci sb_publishable_... --nama "Nama Komunitas"
   ```
   Hasilnya folder `../tofarmer-open-demo` (sejajar dengan `tofarmer-open`).
2. **Buat repo publik di GitHub:** di Organization, **New repository**, nama `tofarmer-open-demo`, **Public**, kosong (tanpa README, `.gitignore`, atau lisensi), hash algoritma SHA-1 (bawaan).
3. **Dorong isinya:**
   ```
   cd ../tofarmer-open-demo
   git init -b main
   git config user.name  "$(git -C ../tofarmer-open config user.name)"
   git config user.email "$(git -C ../tofarmer-open config user.email)"
   git add . && git commit -m "Demo"
   git remote add origin git@github.com:tofarmer-open/tofarmer-open-demo.git
   git push -u origin main
   ```
4. **Aktifkan Pages:** di repo demo, **Settings**, **Pages**, bagian **Build and deployment**: Source **Deploy from a branch**, Branch `main`, folder `/ (root)`, **Save**. Tunggu satu sampai dua menit; alamatnya muncul di bagian atas halaman Pages:
   `https://tofarmer-open.github.io/tofarmer-open-demo/`
5. **Izinkan alamat itu di Supabase:** Edge Functions, **Secrets**, ubah `ALLOWED_ORIGINS` menjadi
   `http://localhost:8080,https://tofarmer-open.github.io`
   Hanya asal (skema dan nama host), huruf kecil, **tanpa jalur** (`/tofarmer-open-demo/` jangan ditulis) dan tanpa garis miring di akhir. Bila fungsi tetap menolak, deploy ulang `vault` dan `aksi`.
6. **Buka alamat Pages** dan coba: daftar, kirim aksi, reaksi, komentar.

## Memperbarui demo
Bila halaman web berubah: jalankan lagi perintah langkah 1 (menimpa berkas di folder demo), lalu di folder demo `git add -A && git commit -m "Perbarui" && git push`. Pages membangun ulang otomatis.

## Hal yang perlu diwaspadai
- **Situs ini publik.** Siapa pun yang tahu alamatnya bisa mendaftar dan mengirim aksi ke proyek percobaanmu, dan belum ada pembatas laju. Saat tidak sedang menguji, tutup pendaftaran:
  ```sql
  update public.app_settings set value = jsonb_set(value, '{pendaftaran_terbuka}', 'false') where key = 'keamanan';
  ```
  (ganti `'false'` menjadi `'true'` untuk membuka lagi).
- **Satu asal untuk seluruh organisasi.** Semua situs Pages di bawah `tofarmer-open.github.io` berbagi asal yang sama, termasuk `localStorage` tempat token sesi disimpan. Jangan menaruh halaman lain yang tidak kamu percayai di Organization yang sama.
- **`config.js` sengaja ikut dikomit di repo demo,** karena berisi hanya nilai publik. Di repo `tofarmer-open`, berkas itu diabaikan git dan tidak boleh dikomit.
- **Proyek gratis dijeda** bila hampir tidak ada aktivitas selama seminggu; saat dijeda, halaman memuat galat sampai proyek dihidupkan lagi dari Dashboard.
- Alamat ini sementara. Domain sendiri bisa dipasang nanti (Settings, Pages, Custom domain), lalu `ALLOWED_ORIGINS` diperbarui.

## Bila ada yang tidak jalan
| Gejala | Penyebab yang paling mungkin |
|---|---|
| Halaman 404 | Pages belum selesai dibangun (lihat tab **Actions**, alur "pages build and deployment"), atau Source belum disetel ke `main` dan `/ (root)`. |
| Pesan "Konfigurasi belum siap" | `config.js` tidak ada atau nilainya tidak valid; jalankan ulang skrip langkah 1 dan dorong lagi. |
| Console menampilkan galat CORS atau "blocked by CORS policy" | `ALLOWED_ORIGINS` belum memuat `https://tofarmer-open.github.io` persis, atau fungsi belum dideploy ulang. |
| Respons `konfigurasi_server` | `SESI_KUNCI` atau `PIN_PEPPER` belum diisi (minimal 32 karakter). |
| Respons `keamanan_belum_dikonfigurasi` | Baris `keamanan` belum dimasukkan ke `app_settings` (langkah 7 di panduan Supabase). |
| Aksi tidak muncul di beranda | Aksi privat tidak ditampilkan; atau kebijakan baca publik belum terpasang (jalankan `semua.sql` utuh). |

## Pengaturan tambahan untuk Pages dari repo ini
Di **Settings → Secrets and variables → Actions → Variables** (opsional):
- `WHATSAPP_ADMIN`: nomor tombol WhatsApp di beranda, contoh `6281234567890`.
- `KEBIJAKAN_BERANDA`: JSON satu objek, contoh `{"persenPaket":"2%","fase":[{"target":100,"paket":"Teh"}],"walletDikecualikan":""}`.

Setelah mengubahnya, jalankan ulang alur **Deploy ToFarmer Pages**. Tambahkan alamat Pages ke `ALLOWED_ORIGINS` di Supabase.
