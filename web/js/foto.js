// Memotong foto menjadi persegi kecil agar muat dalam batas permintaan vault.
export async function perkecil(berkas) {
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


// Foto postingan: sisi terpanjang maksimal 1280 px agar hemat kuota dan penyimpanan.
export async function perkecilGambar(berkas) {
  const g = await createImageBitmap(berkas);
  const skala = Math.min(1, 1280 / Math.max(g.width, g.height));
  const c = document.createElement("canvas");
  c.width = Math.round(g.width * skala);
  c.height = Math.round(g.height * skala);
  c.getContext("2d").drawImage(g, 0, 0, c.width, c.height);
  return new Promise((ok, gagal) => c.toBlob((b) => (b ? ok(b) : gagal(new Error("foto tidak terbaca"))), "image/jpeg", 0.8));
}
