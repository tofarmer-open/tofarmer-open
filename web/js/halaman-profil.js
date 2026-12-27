// Panel pengaturan di halaman profil sendiri: foto, bio, dan PIN.
import { jalankan } from "./halaman-umum.js";
import { pesanDari, tampilPesan } from "./tampilan.js";

// Memotong foto menjadi persegi kecil agar muat dalam batas permintaan vault.
async function perkecil(berkas) {
  const g = await createImageBitmap(berkas);
  const sisi = Math.min(g.width, g.height);
  for (const [px, mutu] of [[192, 0.8], [160, 0.7], [128, 0.6], [96, 0.6]]) {
    const c = document.createElement("canvas");
    c.width = c.height = px;
    c.getContext("2d").drawImage(g, (g.width - sisi) / 2, (g.height - sisi) / 2, sisi, sisi, 0, 0, px, px);
    const data = c.toDataURL("image/jpeg", mutu).split(",")[1];
    if (data.length <= 14000) return data;
  }
  throw new Error("foto terlalu besar");
}

export async function mulai(dok, klien) {
  const $ = (id) => dok.getElementById(id);
  async function jalankanAksi(tombol, kerja) {
    tombol.disabled = true;
    try {
      await kerja();
    } catch (e) {
      tampilPesan(dok, $("pesan-atur"), pesanDari(e), true);
    } finally {
      tombol.disabled = false;
    }
  }
  $("simpan-foto").addEventListener("click", (e) => jalankanAksi(e.target, async () => {
    const berkas = $("berkas-foto").files[0];
    if (!berkas) return;
    await klien.unggahAvatar(await perkecil(berkas));
    dok.defaultView.location.reload();
  }));
  $("simpan-bio").addEventListener("click", (e) => jalankanAksi(e.target, async () => {
    await klien.ubahBio($("isi-bio").value.trim());
    dok.defaultView.location.reload();
  }));
  $("simpan-pin").addEventListener("click", (e) => jalankanAksi(e.target, async () => {
    await klien.gantiPin($("pin-lama").value, $("pin-baru").value);
    $("pin-lama").value = $("pin-baru").value = "";
    tampilPesan(dok, $("pesan-atur"), "PIN sudah diganti.");
  }));
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
