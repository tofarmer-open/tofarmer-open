# Memasang di Supabase lewat Dashboard (tanpa terminal)

Untuk proyek percobaan. Semua dilakukan di browser. **Status:** urutan inti (SQL, fungsi `vault` dan `aksi`, daftar, kirim aksi, reaksi, komentar) sudah dicoba di Supabase sungguhan dan berjalan (27 Desember 2026, uji lokal). Label menu Dashboard bisa berubah; catat bagian yang berbeda atau gagal.

Jangan menempelkan kata sandi database, kunci secret, `SESI_KUNCI`, atau `PIN_PEPPER` ke chat atau repo. Pesan galat saja sudah cukup untuk meminta bantuan.

## A. Organization dan proyek
1. Buka supabase.com/dashboard dan masuk dengan GitHub.
2. Buka daftar organization (kiri atas), pilih **New organization**: nama bebas (misalnya `tofarmer-open`), jenis Personal, paket **Free**.
3. Di organization itu, **New project**: nama `tofarmer-open-uji`, buat kata sandi database yang kuat dan simpan di pengelola kata sandi, wilayah **Southeast Asia (Singapore)**. Biarkan Data API menyala (halaman web membaca data publik lewat API itu). Tunggu proyek siap.

## B. Tabel dan fungsi database
4. Buka **SQL Editor**, **New query**.
5. Buka berkas `core/sql/semua.sql` di repo (GitHub atau berkas lokal), salin **seluruh** isinya, tempel, lalu **Run**. Hasil yang diharapkan: berhasil tanpa baris. Skrip ini dimaksudkan dijalankan sekali pada proyek kosong; bila ada galat, seluruh skrip biasanya dibatalkan. Kirim teks galat dan nama berkas di bagian yang disebut (komentar `-- ===== 000N_... =====`).
6. Periksa (query baru): hasilnya harus `0`.
   ```sql
   select count(*) as tabel_tanpa_rls from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
   ```
7. Isi kebijakan keamanan (query baru). **Angka ini hanya untuk uji**; komunitas sungguhan menentukan sendiri.
   ```sql
   insert into public.app_settings (key, value) values
   ('keamanan', '{"maks_salah_pin": 5, "kunci_menit": 15, "sesi_hari": 30, "kode_reset_menit": 60, "kode_reset_maks_salah": 5, "pendaftaran_terbuka": true}'),
   ('poin_dan_pangkat', '{"xp_per_aksi": {"1": 5, "2": 5, "3": 5, "4": 5, "5": 5}, "maks_xp_aksi_per_hari": 15}');
   ```
   Baris kedua opsional; tanpa itu tidak ada XP yang diberikan.

## C. Edge Function (dari editor)
8. Buka **Edge Functions**, **Deploy a new function**, **Via Editor**.
   - Nama persis `vault`. Hapus isi contoh, tempel **seluruh** isi `dashboard/vault/index.ts`, **Deploy**.
   - Ulangi dengan nama persis `aksi` dan isi `dashboard/aksi/index.ts`.
9. Untuk masing-masing fungsi, buka pengaturannya dan **matikan verifikasi JWT** ("Verify JWT" atau "Enforce JWT verification"). Alasannya: kunci publishable baru bukan JWT, dan fungsi ini membuktikan sesi sendiri dengan token bertanda tangan.
10. Buka **Secrets** untuk Edge Functions dan tambahkan tiga rahasia:
    - `SESI_KUNCI`: acak, minimal 32 karakter.
    - `PIN_PEPPER`: acak, minimal 32 karakter, **berbeda** dari yang pertama.
    - `ALLOWED_ORIGINS`: `http://localhost:8080` (untuk uji lokal; asal produksi ditambahkan nanti, dipisah koma).

    Membuat nilai acak: pengelola kata sandi, atau di terminal `openssl rand -base64 48`.
    `SUPABASE_URL` dan kunci server disuntikkan platform; tidak perlu diisi.
    Bila fungsi menjawab `konfigurasi_server` padahal rahasia sudah diisi, deploy ulang fungsinya.

## D. Halaman web
11. Di **Project Settings**, bagian **API Keys**, salin **Project URL** dan **Publishable key** (`sb_publishable_...`). Kunci **Secret** jangan disalin ke mana pun.
12. Di folder `web/`: salin `config.example.js` menjadi `config.js`, isi `supabaseUrl` dan `anonKey` (publishable key tadi).
13. Jalankan `python3 -m http.server -d web 8080` dan buka `http://localhost:8080`. Untuk menguji lewat alamat `github.io` sungguhan, lihat [DEMO_GITHUB_PAGES.md](DEMO_GITHUB_PAGES.md).

## E. Mencoba
14. Buka `http://localhost:8080/masuk.html` dan daftar dengan nama dan PIN 6 digit. Lalu buka `/kirim.html` untuk mengirim aksi, dan `/index-utama.html` untuk memberi **Sruput** atau **Cangkul** dan **Komentar**. (`index.html` adalah halaman depan; feed Core ada di `index-utama.html`.)
15. Angkat diri sendiri menjadi admin (SQL Editor), ganti `nama` dengan nama penggunamu:
    ```sql
    update public.profiles set role = 'admin' where lower(username) = lower('nama');
    ```
16. Bila ada yang gagal: Dashboard, Edge Functions, pilih fungsi, **Logs**; dan di browser tekan F12, tab **Console** dan **Network**. Kirim pesan galatnya.

## F. Pengaturan komunitas dan pembaruan

**Isian `web/config.js`** selain alamat dan kunci publik (lihat `web/config.example.js`): `whatsappAdmin`, `persenPaket`, `fase`, `walletDikecualikan`. Bila kosong, bagian terkait di beranda disembunyikan.

**Sumbang Ilmu:** isi ambang dukungan agar ilmu bisa naik menjadi Ilmu Baku (angka ditentukan komunitas), di SQL Editor:
```sql
insert into public.app_settings (key, value) values ('kebijakan_ilmu', '{"ambang_suara_ilmu_baku": 3}');
```

**Mengisi ilmu:** dari Pusat Ilmu, **Buat Ilmu Baru** lalu gate 1 sampai 3. Tidak perlu AI; teks dirakit dari jawaban warga dan bisa disunting sebelum diajukan. Satu akun menyimpan satu draf.

**Halaman Tentang:** `web/html/tentang.html` berisi tulisan ToFarmer sebagai contoh. Ganti isi di dalam `<div class="post-body">` dengan cerita dan aturan komunitasmu.

**Foto postingan:** bucket publik `post` dibuat otomatis oleh fungsi `aksi` pada unggahan pertama (JPEG, maksimal 1 MB).

**Foto profil:** bucket Storage publik `avatar` dibuat otomatis oleh fungsi `vault` pada unggahan pertama.

**Mencoba profil:** buka `/index-utama.html`, ganti foto lewat tanda ✏️, lalu **Lihat Profil** untuk mencoba ⚙️ (bio, ganti PIN), 🔔, dan ✉️ (kirim pesan antar dua akun).

**Memperbarui pemasangan lama:** ambil kode terbaru, tempel ulang `dashboard/vault/index.ts` dan `dashboard/aksi/index.ts` ke fungsi masing-masing, **Deploy**, dan biarkan **Verify JWT** mati. Bila SQL berubah, ikuti catatan rilisnya. Muat ulang halaman di jendela privat agar berkas lama di cache tidak terpakai.

**Galat yang sering muncul:**
- CORS: alamat halaman belum ada di `ALLOWED_ORIGINS`.
- `aksi_tidak_dikenal`: fungsi di Supabase masih versi lama, deploy ulang.
- `... is not a function` di Console: browser memakai JavaScript lama dari cache.

## Membuat ulang berkas Dashboard
`dashboard/*` dan `core/sql/semua.sql` dihasilkan otomatis. Jangan disunting; ubah sumbernya di `core/`, lalu:
```
cd tools && npm install && npm run bangun
```
CI memeriksa bahwa hasilnya selalu mutakhir.
