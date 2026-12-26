import { jalankan } from "./halaman-umum.js";
import { el, kartuAksi, tampilPesan, pesanDari } from "./tampilan.js";

const BATAS = 10;

export async function mulai(dok, klien, opsi = {}) {
  const nama = opsi.config?.namaKomunitas || "Komunitas";
  dok.title = nama;
  dok.getElementById("nama-situs").textContent = nama;

  const menu = dok.getElementById("menu");
  function gambarMenu() {
    const s = klien.sesi();
    menu.replaceChildren();
    if (s) {
      menu.append(el(dok, "a", { kelas: "tombol", href: "kirim.html" }, "Kirim aksi"));
      const keluar = el(dok, "button", { type: "button", kelas: "sekunder", id: "tombol-keluar" }, `Keluar (${s.profile.username})`);
      keluar.addEventListener("click", () => { klien.keluar(); (opsi.ke || ((u) => dok.defaultView.location.assign(u)))("index.html"); });
      menu.append(keluar);
    } else {
      menu.append(el(dok, "a", { kelas: "tombol", href: "masuk.html" }, "Masuk atau daftar"));
    }
  }

  const pesan = dok.getElementById("pesan");
  const daftar = dok.getElementById("daftar-aksi");
  const lagi = dok.getElementById("muat-lagi");
  let terakhir = null;

  const onPesan = (t, g) => tampilPesan(dok, pesan, t, g);
  const kartu = (a) => kartuAksi(dok, a, { klien, sesi: klien.sesi(), sekarang: opsi.sekarang, onPesan, onMuatUlang: () => muat(true) });

  async function muat(awal) {
    lagi.disabled = true;
    if (awal) gambarMenu();
    try {
      const baris = await klien.bacaFeed({ batas: BATAS, sebelum: awal ? null : terakhir });
      if (awal) { daftar.replaceChildren(); tampilPesan(dok, pesan, ""); }
      for (const a of baris) daftar.append(kartu(a));
      if (baris.length) terakhir = baris[baris.length - 1].dibuat;
      if (awal && !baris.length) tampilPesan(dok, pesan, "Belum ada aksi. Jadilah yang pertama.");
      lagi.classList.toggle("sembunyi", baris.length < BATAS);
    } catch (e) {
      tampilPesan(dok, pesan, pesanDari(e), true);
    } finally {
      lagi.disabled = false;
    }
  }
  lagi.addEventListener("click", () => muat(false));
  await muat(true);
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
