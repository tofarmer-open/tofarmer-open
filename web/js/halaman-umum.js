// Pembantu halaman: tema, konfigurasi, dan penjalan otomatis di browser.
import { buatKlien } from "./klien.js";
import { tampilPesan } from "./tampilan.js";

const KUNCI_TEMA = "tofarmer.tema";
const URUTAN = ["otomatis", "terang", "gelap"];

export function terapkanTema(dok, pilihan) {
  if (pilihan === "terang" || pilihan === "gelap") dok.documentElement.setAttribute("data-tema", pilihan);
  else dok.documentElement.removeAttribute("data-tema");
}

export function pasangTema(dok, penyimpanan, bawaan = "otomatis") {
  let sekarang = bawaan;
  try { const s = penyimpanan?.getItem(KUNCI_TEMA); if (URUTAN.includes(s)) sekarang = s; } catch { /* abaikan */ }
  if (!URUTAN.includes(sekarang)) sekarang = "otomatis";
  terapkanTema(dok, sekarang);
  const tombol = dok.getElementById("tombol-tema");
  if (!tombol) return;
  const label = () => { tombol.textContent = "Tema: " + sekarang; };
  label();
  tombol.addEventListener("click", () => {
    sekarang = URUTAN[(URUTAN.indexOf(sekarang) + 1) % URUTAN.length];
    terapkanTema(dok, sekarang);
    try { penyimpanan?.setItem(KUNCI_TEMA, sekarang); } catch { /* abaikan */ }
    label();
  });
}

// Dipanggil otomatis oleh tiap halaman di browser (tidak dipakai di uji).
export async function jalankan(mulai) {
  const dok = document;
  const pesan = dok.getElementById("pesan");
  let config, klien;
  try {
    config = (await import("../config.js")).default;
    klien = buatKlien({ config, penyimpanan: window.localStorage });
  } catch (e) {
    if (pesan) tampilPesan(dok, pesan, "Konfigurasi belum siap: salin config.example.js menjadi config.js dan isi nilainya. (" + (e && e.message ? e.message : "galat") + ")", true);
    return;
  }
  pasangTema(dok, window.localStorage, config.tema);
  await mulai(dok, klien, { config, ke: (u) => window.location.assign(u) });
}
