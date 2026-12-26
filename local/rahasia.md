# Nama rahasia (hanya di Secrets platform)

Tidak ada nilai di berkas ini.

## Rahasia (Edge Functions, Secrets)
- `SESI_KUNCI`: acak, minimal 32 karakter. Mengganti nilainya membuat semua sesi gugur.
- `PIN_PEPPER`: acak, minimal 32 karakter, berbeda dari `SESI_KUNCI`. Mengganti nilainya membuat semua PIN tidak berlaku.

## Disuntikkan platform
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEYS` (kunci `sb_secret_...` baru) atau, pada proyek lama, `SUPABASE_SERVICE_ROLE_KEY`

## Bukan rahasia (konfigurasi lingkungan)
- `ALLOWED_ORIGINS`: asal halaman web yang boleh memanggil fungsi, dipisah koma (hanya skema dan nama host).

Kunci publishable (`sb_publishable_...`) atau anon dan alamat proyek adalah nilai **publik**; keduanya boleh ada di `web/config.js`. Kunci secret dan `service_role` tidak boleh ada di mana pun selain Secrets platform.
