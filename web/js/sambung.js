// Sambungan Supabase dan kontak beranda, diambil dari config.js milik tiap komunitas.
import config from "../config.js";

if (config.supabaseUrl && config.anonKey && window.supabase) {
  window.supabaseClient = window.supabase.createClient(config.supabaseUrl, config.anonKey);
}

// Nomor WhatsApp admin; bila tidak diisi, tombol disembunyikan agar pesan tidak nyasar ke komunitas lain.
const wa = document.querySelector(".tof-wa-float");
if (wa) {
  if (config.whatsappAdmin) wa.href = "https://wa.me/" + String(config.whatsappAdmin).replace(/\D/g, "");
  else wa.style.display = "none";
}
