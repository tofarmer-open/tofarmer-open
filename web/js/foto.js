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

