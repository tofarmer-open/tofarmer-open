# Keamanan

## Melaporkan kerentanan
**Jangan membuka isu publik untuk kerentanan.** Gunakan **Security, Report a vulnerability** di halaman repositori ini (pelaporan privat GitHub). Sertakan langkah untuk mereproduksi dan dampaknya. Jangan menyertakan rahasia atau data pribadi sungguhan.

## Aturan rahasia
- Rahasia (kunci server, `SESI_KUNCI`, `PIN_PEPPER`, frasa dompet, kunci VAPID) hanya di Secrets platform, tidak pernah di kode, konfigurasi, isu, atau chat.
- Pemindai: `python3 tools/cek_rahasia.py`. CI menjalankannya pada setiap perubahan.
- Bila rahasia terlanjur masuk ke kode atau riwayat: putar nilainya (buat yang baru dan cabut yang lama), pindahkan dana bila itu kunci dompet, lalu hapus dari riwayat. Menghapus dari berkas saja tidak cukup.

## Batas yang diketahui
Lihat bagian "Batas yang perlu diketahui" di `core/functions/vault/README.md` dan `web/README.md` (antara lain: belum ada pembatas laju per alamat IP, PIN 6 digit adalah pilihan kemudahan, token sesi di `localStorage`).
