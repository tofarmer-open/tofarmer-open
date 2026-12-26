// Salin menjadi config.js (diabaikan git) dan isi. Hanya nilai publik; rahasia tidak boleh ada di sini.
export default {
  supabaseUrl: "",        // contoh: https://abcdefgh.supabase.co  (tanpa garis miring di akhir)
  anonKey: "",            // kunci publishable (sb_publishable_...) atau anon lama; keduanya publik. Jangan isi kunci secret.
  fungsi: { vault: "vault", aksi: "aksi" },
  namaKomunitas: "",
  tema: "otomatis",       // otomatis, terang, atau gelap
};
