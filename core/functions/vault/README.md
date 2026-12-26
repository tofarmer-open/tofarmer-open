# Fungsi `vault` (Core)

Edge Function untuk akun, sesi, PIN, profil, kode reset, dan pengaturan. Satu `POST` JSON: `{ "action": "...", ... }`.

**Status:** logika (`lib.ts`, `kebijakan.ts`, `logic.ts`) lulus 22 uji dan pemeriksaan tipe strict. `repo_supabase.ts` dan `index.ts` baru diperiksa sintaksnya; **belum dijalankan terhadap proyek Supabase sungguhan**. Uji integrasi pertama dilakukan saat repo ini dipasang pada proyek percobaan.

## Aksi
| Aksi | Masukan | Hasil dan galat utama |
|---|---|---|
| `check` | `username` | `exists` |
| `daftar` | `username`, `pin` | profil dan sesi; `username_tidak_valid`, `format_pin_salah`, `username_dipakai`, `pendaftaran_ditutup` |
| `login` | `username`, `pin` | profil dan sesi; `kredensial_salah`, `pin_salah` (+`sisa`), `terkunci` (+`coba_lagi_menit`) |
| `sesi` | `profile_id`, `token` | profil; `sesi_tidak_valid` |
| `ganti_pin` | sesi, `pin_lama`, `pin_baru` | sesi baru; semua sesi lama gugur |
| `profil_ubah` | sesi, `bio`, `avatar_url`, `email`, `no_hp` | profil |
| `admin_buat_kode_reset` | sesi, `username` | `kode` 8 digit (ditampilkan sekali), masa berlaku |
| `pakai_kode_reset` | `username`, `kode`, `pin_baru` | `ok`; galat selalu `kode_tidak_valid` |
| `admin_pengaturan_simpan` | sesi (admin), `key`, `value` | `ok`; kunci dan nilai divalidasi |

Status HTTP: 200 berhasil, 401 sesi tidak valid, 403 izin ditolak, 429 terkunci, 503 keamanan belum dikonfigurasi, 400 lainnya.

## Model keamanan
- **PIN:** 6 digit, PBKDF2-SHA256 dengan garam acak dan pepper rahasia server. Batas salah dan masa kunci dari kebijakan.
- **Token sesi:** `v1.<kedaluwarsa>.<HMAC>` atas id profil, kedaluwarsa, dan garam PIN. Tidak berlaku untuk profil lain, dan gugur otomatis saat PIN diganti atau direset.
- **Identitas** tidak pernah dipercaya dari isi permintaan, hanya dari `profile_id` + token yang terbukti.
- **Kode reset:** 8 digit, disimpan sebagai HMAC, sekali pakai, hangus setelah batas salah atau kedaluwarsa. Pengurus hanya dapat membuat kode untuk anggota; kode untuk pengurus atau admin hanya oleh admin, dan bukan untuk diri sendiri.
- **Gagal tertutup:** tanpa `app_settings.keamanan` yang valid, `daftar`, `login`, dan aksi PIN ditolak. Tidak ada angka bawaan di kode.
- Konfigurasi `keamanan` yang rusak ditolak saat disimpan, supaya admin tidak mengunci seluruh anggota.

## Pemasangan
1. Jalankan migrasi `core/sql/0001` sampai `0008`.
2. Isi kebijakan dan angkat admin pertama (ganti semua `<...>` dengan nilai pilihan komunitas):
   ```sql
   insert into public.app_settings (key, value) values ('keamanan',
     '{"maks_salah_pin": <n>, "kunci_menit": <n>, "sesi_hari": <n>, "kode_reset_menit": <n>, "kode_reset_maks_salah": <n>, "pendaftaran_terbuka": <true atau false>}');
   -- setelah admin pertama mendaftar lewat aplikasi:
   update public.profiles set role = 'admin' where lower(username) = lower('<nama>');
   ```
3. Atur rahasia (minimal 32 karakter; buat dengan `openssl rand -base64 48`; jangan pernah ditulis di kode):
   ```
   supabase secrets set SESI_KUNCI=... PIN_PEPPER=... ALLOWED_ORIGINS=https://domain-anda.id
   supabase functions deploy vault
   supabase functions deploy aksi
   ```
   Kode fungsi ada di `core/functions/`, bukan `supabase/functions/`; lihat `supabase/config.toml.example` untuk penunjuk titik masuk (belum diuji pada CLI sungguhan).
   `SUPABASE_URL` dan kunci server disuntikkan platform: `SUPABASE_SECRET_KEYS` (kunci `sb_secret_...` baru) atau, untuk proyek lama, `SUPABASE_SERVICE_ROLE_KEY`; kode memilih yang tersedia. **Matikan verifikasi JWT** pada fungsi ini: kunci publishable baru bukan JWT, dan fungsi membuktikan sesi sendiri. Tanpa terminal: lihat [../../docs/PEMASANGAN_SUPABASE.md](../../../docs/PEMASANGAN_SUPABASE.md).
4. Mengganti `PIN_PEPPER` membuat semua PIN tidak berlaku; mengganti `SESI_KUNCI` membuat semua sesi gugur.

## Dipakai fungsi modul
Fungsi modul membuktikan sesi dengan kunci yang sama, tanpa memanggil `vault`:
```ts
import { autentikasi } from "../../core/functions/vault/logic.ts";
const a = await autentikasi(badan, { repo, sesiKunci, now: () => Date.now() }); // repo: ambilPin dan ambilProfil
if ("gagal" in a) return respons(401, a.gagal);
const profil = a.profil; // identitas terbukti
```


## Batas yang perlu diketahui
- Tidak ada pembatas laju per alamat IP untuk `daftar` dan `check`; pasang di gerbang (Cloudflare, atau aturan Supabase). Kunci PIN hanya melindungi per akun.
- `check` dan galat `pin_salah` membuka bahwa sebuah nama pengguna ada.
- PIN 6 digit dengan penguncian adalah pilihan kemudahan, bukan setara kata sandi panjang. Dengan batas dan masa kunci yang wajar, menebak satu akun memerlukan waktu bertahun-tahun, tetapi pilihan ini perlu diketahui komunitas.
- Setiap permintaan bersesi membaca database satu atau dua kali.
- Log akses mencatat aksi dan hasilnya, bukan PIN atau isi permintaan.

## Menjalankan uji
```
node --test core/functions/vault/tests/vault.test.ts
```
Butuh Node 22.18 atau lebih baru (menjalankan TypeScript langsung).
