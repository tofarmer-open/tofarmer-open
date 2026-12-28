// Pembantu tampilan. Seluruh teks dari pengguna dimasukkan sebagai node teks (tidak pernah innerHTML),
// sehingga isi buatan pengguna tidak dapat menyisipkan elemen atau skrip.
import { GalatKlien } from "./klien.js";

export const NAMA_PILAR = { 1: "Komunitas dan Narasi", 2: "Inovasi dan Teknologi", 3: "Ladang Belajar", 4: "Finansial dan Investasi", 5: "Refleksi Petapa" };

export function el(dok, tag, atribut = {}, ...anak) {
  const e = dok.createElement(tag);
  for (const [k, v] of Object.entries(atribut)) {
    if (v === null || v === undefined || v === false) continue;
    if (/^on/i.test(k) || k === "style") throw new Error("atribut " + k + " dilarang; pakai addEventListener dan kelas CSS");
    if (k === "kelas") e.className = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const a of anak.flat()) {
    if (a === null || a === undefined || a === false) continue;
    e.append(typeof a === "string" || typeof a === "number" ? dok.createTextNode(String(a)) : a);
  }
  return e;
}

export function urlHttps(v) {
  if (typeof v !== "string" || v.length > 500) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

export function formatWaktu(iso, sekarang = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const d = Math.max(0, Math.floor((sekarang - t) / 1000));
  if (d < 60) return "baru saja";
  if (d < 3600) return `${Math.floor(d / 60)} menit lalu`;
  if (d < 86400) return `${Math.floor(d / 3600)} jam lalu`;
  if (d < 7 * 86400) return `${Math.floor(d / 86400)} hari lalu`;
  return new Date(t).toISOString().slice(0, 10);
}

export function tampilPesan(dok, wadah, teks, galat = false) {
  wadah.replaceChildren();
  if (!teks) return;
  wadah.append(el(dok, "p", { kelas: "pesan" + (galat ? " galat" : ""), role: galat ? "alert" : "status" }, teks));
}

export const pesanDari = (e) => (e instanceof GalatKlien ? e.pesan : "Terjadi kesalahan. Coba lagi.");

// Kartu satu aksi. opsi: { klien, sesi, sekarang, onPesan(teks, galat), onMuatUlang() }
export function kartuAksi(dok, aksi, opsi) {
  const { klien, sesi, onPesan, onMuatUlang } = opsi;
  const sekarang = opsi.sekarang ? opsi.sekarang() : Date.now();
  const milikSendiri = !!sesi && sesi.profile.id === aksi.profile_id;
  // Bila sesi berakhir, muat ulang dulu (tampilan kembali ke tamu), baru tampilkan pesan agar tidak ikut terhapus.
  const gagalDengan = async (e) => {
    if (e instanceof GalatKlien && e.kode === "sesi_tidak_valid") await onMuatUlang();
    onPesan(pesanDari(e), true);
  };

  const sruput = el(dok, "button", { type: "button", kelas: "sekunder", "data-reaksi": "sruput", disabled: !sesi, title: sesi ? "Sruput" : "Masuk untuk bereaksi" }, `Sruput (${aksi.sruput_count})`);
  const cangkul = el(dok, "button", { type: "button", kelas: "sekunder", "data-reaksi": "cangkul", disabled: !sesi, title: sesi ? "Cangkul" : "Masuk untuk bereaksi" }, `Cangkul (${aksi.cangkul_count})`);
  for (const [tombol, tipe] of [[sruput, "sruput"], [cangkul, "cangkul"]]) {
    tombol.addEventListener("click", async () => {
      tombol.disabled = true;
      try { await klien.reaksi(aksi.id, tipe); await onMuatUlang(); } catch (e) { tombol.disabled = !sesi; await gagalDengan(e); }
    });
  }

  const wadahKomentar = el(dok, "div", { kelas: "komentar sembunyi" });
  const tombolKomentar = el(dok, "button", { type: "button", kelas: "sekunder", "data-komentar": "ya", "aria-expanded": "false" }, "Komentar");
  // Komentar sendiri mendapat tombol edit; kepemilikan diperiksa lagi di server.
  function barisKomentar(k, baris) {
    if (sesi?.profile.id !== k.profile_id) return baris;
    const ubah = el(dok, "button", { type: "button", "data-ubah-komentar": "ya", "aria-label": "Edit komentar" }, "✏️");
    ubah.addEventListener("click", () => {
      const isi = el(dok, "input", { type: "text", maxlength: "1000", "aria-label": "Edit komentar" });
      isi.value = k.isi;
      const batal = el(dok, "button", { type: "button" }, "Batal");
      const form = el(dok, "form", { kelas: "baris" }, isi, el(dok, "button", { type: "submit" }, "Simpan"), batal);
      batal.addEventListener("click", () => form.replaceWith(baris));
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        if (!isi.value.trim()) return;
        try { await klien.ubahKomentar(k.id, isi.value); await muatKomentar(); } catch (e) { await gagalDengan(e); }
      });
      baris.replaceWith(form);
      isi.focus();
    });
    baris.append(" ", ubah);
    return baris;
  }
  async function muatKomentar() {
    wadahKomentar.replaceChildren(el(dok, "p", { kelas: "meta" }, "Memuat komentar..."));
    try {
      const daftar = await klien.bacaKomentar(aksi.id);
      wadahKomentar.replaceChildren();
      if (!daftar.length) wadahKomentar.append(el(dok, "p", { kelas: "meta" }, "Belum ada komentar."));
      for (const k of daftar) wadahKomentar.append(barisKomentar(k, el(dok, "p", {}, el(dok, "a", { href: "profile.html?u=" + encodeURIComponent(k.penulis.username) }, el(dok, "strong", {}, k.penulis.username)), ": ", k.isi, " ", el(dok, "span", { kelas: "meta" }, formatWaktu(k.dibuat, sekarang)))));
      if (sesi) {
        const isi = el(dok, "input", { type: "text", maxlength: "1000", "aria-label": "Tulis komentar", "data-isi-komentar": "ya" });
        const kirim = el(dok, "button", { type: "submit" }, "Kirim");
        const form = el(dok, "form", { kelas: "baris" }, isi, kirim);
        form.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          if (!isi.value.trim()) return;
          kirim.disabled = true;
          try { await klien.komentar(aksi.id, isi.value); await muatKomentar(); } catch (e) { kirim.disabled = false; await gagalDengan(e); }
        });
        wadahKomentar.append(form);
      }
    } catch (e) { wadahKomentar.replaceChildren(); await gagalDengan(e); }
  }
  tombolKomentar.addEventListener("click", async () => {
    const buka = wadahKomentar.classList.contains("sembunyi");
    wadahKomentar.classList.toggle("sembunyi", !buka);
    tombolKomentar.setAttribute("aria-expanded", String(buka));
    if (buka) await muatKomentar();
  });

  const tombol = [sruput, cangkul, tombolKomentar];
  if (milikSendiri) {
    const hapus = el(dok, "button", { type: "button", kelas: "sekunder", "data-hapus": "ya" }, "Hapus");
    hapus.addEventListener("click", async () => {
      if (!dok.defaultView.confirm("Hapus aksi ini?")) return;
      hapus.disabled = true;
      try { await klien.hapusAksi(aksi.id); await onMuatUlang(); } catch (e) { hapus.disabled = false; await gagalDengan(e); }
    });
    tombol.push(hapus);
  }

  const gambar = urlHttps(aksi.media_url);
  return el(dok, "article", { kelas: "kartu", "data-aksi": aksi.id },
    el(dok, "h2", {}, aksi.judul_aksi === "Feed Post" ? "" : aksi.judul_aksi, el(dok, "span", { kelas: "pilar" }, NAMA_PILAR[aksi.pilar_aksi] || "")),
    el(dok, "p", { kelas: "meta" }, aksi.penulis.username, " · ", formatWaktu(aksi.dibuat, sekarang)),
    aksi.deskripsi_proses ? el(dok, "p", { kelas: "uraian" }, aksi.deskripsi_proses) : null,
    gambar ? el(dok, "img", { src: gambar, alt: "Gambar untuk: " + aksi.judul_aksi, loading: "lazy", referrerpolicy: "no-referrer" }) : null,
    el(dok, "div", { kelas: "baris" }, ...tombol),
    wadahKomentar,
  );
}
