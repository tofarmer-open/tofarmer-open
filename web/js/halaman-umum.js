// Pembantu halaman: tema, konfigurasi, dan penjalan otomatis di browser.
import { buatKlien } from "./klien.js";
import { tampilPesan } from "./tampilan.js";

const KUNCI_TEMA = "tofarmer.tema";
const URUTAN = ["otomatis", "terang", "gelap"];

function temaBawaan(dok, cadangan = "terang") {
  const dariHalaman = dok.documentElement?.getAttribute("data-tema-default");
  return dariHalaman === "terang" || dariHalaman === "gelap"
    ? dariHalaman
    : (cadangan === "gelap" ? "gelap" : "terang");
}

export function terapkanTema(dok, pilihan, bawaan = "terang") {
  const efektif = pilihan === "terang" || pilihan === "gelap"
    ? pilihan
    : bawaan;
  dok.documentElement.setAttribute("data-tema", efektif);
  return efektif;
}

export function pasangTema(dok, penyimpanan, bawaan = "terang") {
  const defaultHalaman = temaBawaan(dok, bawaan);
  let sekarang = "otomatis";
  try {
    const tersimpan = penyimpanan?.getItem(KUNCI_TEMA);
    if (URUTAN.includes(tersimpan)) sekarang = tersimpan;
  } catch { /* penyimpanan mungkin diblokir */ }

  const tombol = dok.getElementById("tombol-tema");
  const perbarui = () => {
    const efektif = terapkanTema(dok, sekarang, defaultHalaman);
    if (tombol) {
      tombol.textContent = sekarang === "otomatis"
        ? `Tema: bawaan halaman (${efektif})`
        : `Tema: ${efektif}`;
      tombol.setAttribute("aria-label", `Tema saat ini ${efektif}. Klik untuk mengganti tema.`);
    }
  };

  perbarui();
  if (!tombol) return;

  tombol.addEventListener("click", () => {
    sekarang = URUTAN[(URUTAN.indexOf(sekarang) + 1) % URUTAN.length];
    try { penyimpanan?.setItem(KUNCI_TEMA, sekarang); } catch { /* abaikan */ }
    perbarui();
  });

  // Sinkronkan perubahan preferensi dari tab/halaman lain.
  dok.defaultView?.addEventListener("storage", (peristiwa) => {
    if (peristiwa.key !== KUNCI_TEMA) return;
    sekarang = URUTAN.includes(peristiwa.newValue) ? peristiwa.newValue : "otomatis";
    perbarui();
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
