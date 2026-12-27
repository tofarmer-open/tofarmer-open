// Salin menjadi config.js (diabaikan git) dan isi. Hanya nilai publik; rahasia tidak boleh ada di sini.
export default {
  supabaseUrl: "",        // contoh: https://abcdefgh.supabase.co  (tanpa garis miring di akhir)
  anonKey: "",            // kunci publishable (sb_publishable_...) atau anon lama; keduanya publik. Jangan isi kunci secret.
  fungsi: { vault: "vault", aksi: "aksi" },
  namaKomunitas: "",
  whatsappAdmin: "",      // contoh: 6281234567890; kosong = tombol WhatsApp di beranda disembunyikan
  persenPaket: "",        // contoh: "2%"
  fase: [],               // contoh: [{ target: 100, paket: "Teh" }]; kosong = tangga fase disembunyikan
  walletDikecualikan: "", // id profil yang tidak dihitung dalam total aset
  tema: "otomatis",       // otomatis, terang, atau gelap
};
