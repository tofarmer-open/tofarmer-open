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

// Kebijakan komunitas. Bila tidak diisi, angka tidak ditampilkan dan tangga fase disembunyikan.
window.faseKomunitas = Array.isArray(config.fase) ? config.fase : [];
window.walletDikecualikan = config.walletDikecualikan || "";
if (config.persenPaket) {
  document.querySelectorAll("[data-persen]").forEach((el) => { el.textContent = config.persenPaket; });
}
const kotakFase = document.querySelector(".fase-box");
if (kotakFase && !window.faseKomunitas.length) kotakFase.style.display = "none";
