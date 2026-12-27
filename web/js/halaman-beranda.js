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
    if (postBox) return gambarAkun(s);
    if (s) {
      menu.append(el(dok, "a", { kelas: "tombol", href: "kirim.html" }, "Kirim aksi"));
      const keluar = el(dok, "button", { type: "button", kelas: "sekunder", id: "tombol-keluar" }, `Keluar (${s.profile.username})`);
      keluar.addEventListener("click", () => { klien.keluar(); (opsi.ke || ((u) => dok.defaultView.location.assign(u)))("index.html"); });
      menu.append(keluar);
    } else {
      menu.append(el(dok, "a", { kelas: "tombol", href: "masuk.html" }, "Masuk atau daftar"));
    }
  }

  // Beranda utama: akun dan kotak posting menyatu seperti versi live.
  const postBox = dok.getElementById("postBox");
  const pindah = opsi.ke || ((u) => dok.defaultView.location.assign(u));
  function gambarAkun(s) {
    const chip = (t) => el(dok, "div", { kelas: "chip" }, t);
    dok.getElementById("profileInfo").replaceChildren(
      el(dok, "div", { kelas: "user" }, s ? "@" + s.profile.username : "@guest · 🌱 BELUM LOGIN"),
      el(dok, "div", { kelas: "baris" }, chip("XP: belum tersedia"), chip("TOF: belum tersedia")));
    if (!s) return menu.append(el(dok, "a", { kelas: "tombol", href: "masuk.html" }, "🔑 MASUK / DAFTAR 🌿"));
    const keluar = el(dok, "button", { type: "button", id: "tombol-keluar" }, "🚪 LOGOUT");
    keluar.addEventListener("click", () => {
      if (!dok.defaultView.confirm("Yakin ingin meninggalkan ladang? 🌱")) return;
      klien.keluar(); pindah("index.html");
    });
    menu.append(keluar);
  }

  function pilihPilar() {
    const PILIHAN = ["🤝 Titik Kumpul", "🤖 Ladang Eksperimen", "🌱 Cerita Tanah & Panen", "☕ Duit...duit dan duit", "🔥 Mode Petapa Gunung"];
    return new Promise((selesai) => {
      const tutup = (n) => { lapis.remove(); selesai(n); };
      const KET = ["Ngopi, ide, ngobrol, santai ,ngonten", "AI, blockchain, robot, dan ide yang kadang “nggak masuk akal”", "Drama masuk kebun", "TOF, aset, strategi biar ladang tetap jalan", "Renungan, kabut pagi, dan pikiran random"];
      const tombol = PILIHAN.map((t, i) => {
        const b = el(dok, "button", { type: "button", "data-pilar": i + 1 }, t + " ", el(dok, "small", {}, KET[i]));
        b.addEventListener("click", () => tutup(i + 1));
        return b;
      });
      const batal = el(dok, "button", { type: "button", kelas: "batal" }, "🐐 batal, kambing panen dulu");
      batal.addEventListener("click", () => tutup(null));
      const lapis = el(dok, "div", { kelas: "lapis-pilar", id: "pilih-pilar" },
        el(dok, "div", { kelas: "kotak-pilar", role: "dialog", "aria-label": "Pilih pilar" },
          el(dok, "h2", {}, "Mau ditanam di ladang mana?"), el(dok, "p", {}, "Pilih dulu temamu 😎"), ...tombol, batal));
      dok.body.append(lapis);
    });
  }

  const tombolPosting = dok.getElementById("tombol-posting");
  let mengirim = false;
  tombolPosting?.addEventListener("click", async () => {
    if (!klien.sesi()) return pindah("masuk.html");
    const teks = postBox.value.trim();
    if (!teks || mengirim) return;
    if (teks.length > 5000) return onPesan("Uraian terlalu panjang (maksimal 5000 karakter).", true);
    mengirim = true; tombolPosting.disabled = true;
    try {
      const pilar = await pilihPilar();
      if (!pilar) return;
      await klien.kirimAksi({ pilar_aksi: pilar, judul_aksi: "Feed Post", deskripsi_proses: teks, media_url: null });
      postBox.value = "";
      await muat(true);
    } catch (e) {
      onPesan(pesanDari(e), true);
    } finally {
      mengirim = false; tombolPosting.disabled = false;
    }
  });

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
