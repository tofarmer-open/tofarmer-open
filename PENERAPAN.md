Paket perubahan tema ToFarmer

Isi:
- web/css/tema.css
- web/js/halaman-umum.js
- web/index.html

Penerapan:
1. Salin ketiga file ke lokasi yang sama di repo tofarmer-open/tofarmer-open.
2. Halaman terang: tambahkan data-tema-default="terang" pada elemen <html>.
   Contoh: <html lang="id" data-tema-default="terang">
3. Halaman gelap (tentang, katalog fitur, dan semua modul):
   <html lang="id" data-tema-default="gelap">
4. Halaman yang belum diberi atribut akan memakai default terang.
5. Preferensi pengguna disimpan di localStorage dengan kunci tofarmer.tema.
   Nilai otomatis mengikuti default halaman; terang/gelap memaksa tema lintas halaman.

Catatan:
- Struktur dan fitur halaman tidak diubah.
- Sistem CSS lama yang memakai token --latar, --panel, --teks, --merek, --aksen,
  --garis, --sorot, --bahaya, dan --fokus tetap didukung.
- Halaman yang belum dimigrasikan ke halaman-umum.js perlu memasang pengelola tema
  yang sama sebelum tombol temanya dapat bekerja.
