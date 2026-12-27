# Klien web Core

Klien tanpa build. `index.html` (halaman depan komunitas), `index-utama.html` (feed: aksi publik, reaksi, komentar), `masuk.html` (login dan daftar), `kirim.html` (kirim aksi). Tema Menoreh Twilight Agritech, versi terang dan gelap (mengikuti sistem; dapat dipilih lewat tombol Tema).

**Status:** 25 uji (jsdom) lulus; daftar, kirim aksi, reaksi, dan komentar sudah dicoba di browser terhadap Supabase sungguhan (uji lokal). `tube.html`, `profile.html`, `desa-tof-isoteri.html`, dan halaman di `html/` masih halaman sementara. Halaman depan belum menampilkan angka aset pada backend Core, dan memakai gaya inline tanpa Content-Security-Policy.

## Menjalankan
1. Pasang backend: migrasi `core/sql/0001` sampai `0009`, isi `app_settings.keamanan` (lihat `core/functions/vault/README.md`), lalu deploy fungsi `vault` dan `aksi`. Tambahkan asal halaman ke rahasia `ALLOWED_ORIGINS`, misalnya `http://localhost:8080`.
2. Salin `config.example.js` menjadi `config.js` dan isi `supabaseUrl` dan `anonKey` (kunci publishable `sb_publishable_...` atau kunci anon lama; keduanya publik, kunci secret jangan).
3. Layani sebagai berkas statis (modul ES tidak jalan lewat `file://`):
   ```
   python3 -m http.server -d web 8080
   ```
   lalu buka `http://localhost:8080`.

## Keamanan tampilan
- Halaman tidak pernah menulis ke tabel; semua penulisan lewat fungsi server bertoken sesi.
- Teks dari pengguna selalu dimasukkan sebagai teks, tidak pernah sebagai HTML. Gambar hanya dari alamat `https://`, dengan `no-referrer`.
- Tidak ada skrip, gaya, atau penangan inline, dan tidak ada font atau skrip dari luar. Setiap halaman membawa Content-Security-Policy lewat tag meta (`script-src 'self'`).
- Alamat Supabase pada `connect-src` mencakup `*.supabase.co` dan `localhost`. Bila memakai domain khusus, ubah tag meta CSP di ketiga halaman. `frame-ancestors` tidak dapat dipasang lewat tag meta; atur di header hosting.

## Batas yang perlu diketahui
- Token sesi disimpan di `localStorage`. Itu rentan bila ada celah XSS; CSP ketat dan tanpa inline adalah mitigasinya. Alternatif cookie httpOnly membutuhkan domain yang sama dengan backend.
- Aksi privat dapat dibuat di backend, tetapi belum ada fungsi baca bersesi, jadi pemiliknya belum bisa melihatnya di beranda. Karena itu formulir belum menyediakan opsi privat.
- Belum ada halaman profil, Ilmu Baku, dompet, dan modul lain.
- Tidak ada pembatas laju di sisi klien; pembatasan harus di gerbang server.

## Menjalankan uji
```
cd web
npm install
npm test
```

## Struktur
```
config.example.js   contoh konfigurasi Lokal (config.js diabaikan git)
css/tema.css        variabel tema terang dan gelap
js/klien.js         klien (tanpa DOM): memanggil fungsi, membaca data publik, menyimpan sesi
js/tampilan.js      pembantu DOM yang aman, kartu aksi
js/halaman-*.js     logika per halaman (dapat diuji tanpa browser)
tests/web.test.mjs  uji
```
