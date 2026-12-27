import { jalankan } from "./halaman-umum.js";
import { perkecil } from "./foto.js";
import { el, kartuAksi, tampilPesan, pesanDari, urlHttps } from "./tampilan.js";

const BATAS = 10;

export async function mulai(dok, klien, opsi = {}) {
  const nama = opsi.config?.namaKomunitas || "Komunitas";
  dok.title = nama;
  dok.getElementById("nama-situs").textContent = nama;

  const menu = dok.getElementById("menu");
  function gambarMenu() {
    const s = klien.sesi();
    menu.replaceChildren();
    if (halamanProfil) return;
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
  // Halaman profil: milik sendiri, atau milik warga lain lewat ?u=nama.
  const halamanProfil = dok.getElementById("profile");
  let pemilik = null;
  function gambarProfil() {
    const s = klien.sesi();
    const nama = new URLSearchParams(dok.defaultView.location.search).get("u");
    pemilik = warga.find((w) => (nama ? w.username.toLowerCase() === nama.toLowerCase() : w.id === s?.profile.id)) || null;
    dok.getElementById("profileWorkspace").classList.toggle("sembunyi", !s || s.profile.id !== pemilik?.id);
    if (!pemilik) {
      halamanProfil.replaceChildren(el(dok, "div", { kelas: "card" }, nama ? "Profil tidak ditemukan di ladang ini" : "🌿 Silakan masuk dulu atau gunakan tautan profil yang valid.",
        nama ? null : el(dok, "a", { kelas: "back-btn", href: "masuk.html" }, "MASUK / DAFTAR")));
      return;
    }
    dok.title = "@" + pemilik.username + " | Profil";
    const angka = (t) => el(dok, "div", { kelas: "card stat" }, el(dok, "small", {}, t), el(dok, "div", {}, "Belum tersedia"));
    const f = foto(pemilik, 110); f.className = "bulat foto-profil";
    halamanProfil.replaceChildren(el(dok, "div", { kelas: "card" }, f,
      el(dok, "h2", {}, "@" + pemilik.username),
      pemilik.bio ? el(dok, "p", { kelas: "bio" }, pemilik.bio) : null,
      el(dok, "div", { kelas: "grid-stats" }, angka("XP"), angka("TOF")),
      el(dok, "div", { kelas: "pangkat" }, "Pangkat & level: belum tersedia"),
      el(dok, "div", { kelas: "karya" }, el(dok, "h3", {}, "🎓 Karya"), el(dok, "p", { kelas: "belum", id: "daftar-karya" }, "Belum ada karya ilmu."))));
    const bio = dok.getElementById("isi-bio");
    if (bio) bio.value = pemilik.bio || "";
    const nm = dok.getElementById("isi-username");
    if (nm) nm.value = pemilik.username;
    klien.bacaKarya?.(pemilik.id).then((k) => {
      if (k.length) dok.getElementById("daftar-karya").replaceChildren(...k.map((i) => el(dok, "div", {}, "📜 " + i.judul + " (" + i.tahap + ")")));
    }).catch(() => {});
  }

  function gambarAkun(s) {
    const chip = (t) => el(dok, "div", { kelas: "chip" }, t);
    dok.getElementById("profileInfo").replaceChildren(
      el(dok, "div", { kelas: "profil" }, foto(warga.find((w) => w.id === s?.profile.id), 48),
        el(dok, "div", { kelas: "profil-isi" },
          el(dok, "div", { kelas: "user" }, s ? "@" + s.profile.username.toUpperCase() : "@guest · 🌱 BELUM LOGIN"),
          el(dok, "div", { kelas: "baris" }, chip("XP: belum tersedia"), chip("TOF: belum tersedia")),
          s ? el(dok, "a", { kelas: "lihat-profil", href: "profile.html" }, "👤 Lihat Profil") : null)));
    if (s && klien.unggahAvatar) {
      const pilih = el(dok, "input", { type: "file", id: "avatarInput", accept: "image/*", kelas: "sembunyi" });
      pilih.addEventListener("change", async () => {
        if (!pilih.files[0]) return;
        try {
          await klien.unggahAvatar(await perkecil(pilih.files[0]));
          await muatWarga();
          await muat(true);
        } catch (e) {
          onPesan(pesanDari(e), true);
        }
      });
      const bungkus = el(dok, "div", { kelas: "foto-bungkus" });
      const gambar = dok.querySelector("#profileInfo img");
      gambar.replaceWith(bungkus);
      bungkus.append(gambar, el(dok, "label", { for: "avatarInput", kelas: "pensil", title: "Ganti foto" }, "✏️"), pilih);
    }
    if (!s) return menu.append(el(dok, "a", { kelas: "tombol", href: "masuk.html" }, "🔑 MASUK / DAFTAR 🌿"));
    const keluar = el(dok, "button", { type: "button", id: "tombol-keluar" }, "🚪 LOGOUT");
    keluar.addEventListener("click", () => {
      if (!dok.defaultView.confirm("Yakin ingin meninggalkan ladang? 🌱")) return;
      klien.keluar(); pindah("index.html");
    });
    menu.append(keluar);
  }

  let warga = [];
  function foto(w, px) {
    return el(dok, "img", { src: urlHttps(w?.avatar_url) || "aset/favicon.png", alt: w?.username || "Warga", width: px, height: px, kelas: "bulat", referrerpolicy: "no-referrer" });
  }
  async function muatWarga() {
    if (!postBox || !klien.bacaWarga) return;
    try { warga = await klien.bacaWarga(); } catch { return; }
    const jumlah = dok.getElementById("jumlah-warga");
    if (jumlah) jumlah.textContent = "Total-" + warga.length;
    dok.getElementById("avatarStack")?.replaceChildren(...warga.slice(0, 16).map((w) => { const f = foto(w, 28); f.className = "avatar-item"; return f; }));
    if (halamanProfil) gambarProfil();
    else if (klien.sesi()) gambarMenu();
  }

  // Menata kartu agar seperti postingan versi live: foto, @nama, tanggal, isi, lalu reaksi.
  function rapikan(k, a) {
    const meta = k.querySelector(".meta");
    meta.textContent = new Date(a.dibuat).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    k.prepend(el(dok, "div", { kelas: "penulis" }, foto(a.penulis, 28), el(dok, "span", { kelas: "user" }, "@" + a.penulis.username)), meta);
    const bagikan = el(dok, "button", { type: "button", "data-bagikan": "ya" }, "📢 Bagikan");
    bagikan.addEventListener("click", async () => {
      const teks = `@${a.penulis.username}: ${a.deskripsi_proses || a.judul_aksi}`;
      const nav = dok.defaultView.navigator;
      try {
        if (nav.share) await nav.share({ text: teks, url: dok.defaultView.location.href });
        else { await nav.clipboard.writeText(teks + " " + dok.defaultView.location.href); onPesan("Tautan disalin."); }
      } catch { /* dibatalkan */ }
    });
    k.querySelector("[data-reaksi=cangkul]").after(bagikan);
    return k;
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
  const kartu = (a) => {
    const k = kartuAksi(dok, a, { klien, sesi: klien.sesi(), sekarang: opsi.sekarang, onPesan, onMuatUlang: () => muat(true) });
    return postBox ? rapikan(k, a) : k;
  };

  async function muat(awal) {
    lagi.disabled = true;
    if (awal) gambarMenu();
    try {
      const baris = await (halamanProfil && !pemilik ? Promise.resolve([]) : klien.bacaFeed({ batas: BATAS, sebelum: awal ? null : terakhir, profil: pemilik?.id }));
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
  await muatWarga();
  await muat(true);
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
