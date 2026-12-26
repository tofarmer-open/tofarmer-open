import { jalankan } from "./halaman-umum.js";
import { NAMA_PILAR, el, tampilPesan, pesanDari, urlHttps } from "./tampilan.js";

export async function mulai(dok, klien, opsi = {}) {
  const ke = opsi.ke || ((u) => dok.defaultView.location.assign(u));
  const pesan = dok.getElementById("pesan");
  if (!klien.sesi()) { tampilPesan(dok, pesan, "Silakan masuk dulu untuk mengirim aksi.", true); ke("masuk.html"); return; }

  const pilar = dok.getElementById("pilar");
  for (const [n, nama] of Object.entries(NAMA_PILAR)) pilar.append(el(dok, "option", { value: n }, `${n}. ${nama}`));

  const form = dok.getElementById("form-kirim");
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const judul = form.elements.judul.value.trim();
    const media = form.elements.media.value.trim();
    if (!judul || judul.length > 140) return tampilPesan(dok, pesan, "Judul wajib diisi (maksimal 140 karakter).", true);
    if (form.elements.deskripsi.value.length > 5000) return tampilPesan(dok, pesan, "Uraian terlalu panjang (maksimal 5000 karakter).", true);
    if (media && !urlHttps(media)) return tampilPesan(dok, pesan, "Alamat gambar harus berawalan https://.", true);
    const tombol = form.querySelector("button[type=submit]");
    tombol.disabled = true;
    try {
      const r = await klien.kirimAksi({ pilar_aksi: Number(pilar.value), judul_aksi: judul, deskripsi_proses: form.elements.deskripsi.value, media_url: media || null });
      const xp = r.aksi && r.aksi.xp_diberi;
      tampilPesan(dok, pesan, "Aksi terkirim." + (xp > 0 ? ` Kamu mendapat ${xp} XP.` : ""));
      form.reset();
    } catch (e) {
      tampilPesan(dok, pesan, pesanDari(e), true);
    } finally {
      tombol.disabled = false;
    }
  });
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
