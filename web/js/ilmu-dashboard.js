// Dashboard Pusat Ilmu. Tampilan dari versi live; suara dan kenaikan ke Ilmu Baku dihitung server.
import { jalankan } from "./halaman-umum.js";
import { el, pesanDari } from "./tampilan.js";

export async function mulai(dok, klien, opsi) {
  const $ = (id) => dok.getElementById(id);
  const s = klien.sesi();
  const tampil = (id, ya) => { if ($(id)) $(id).style.display = ya ? "" : "none"; };
  tampil("auth-section", !s);
  tampil("user-section", !!s);
  $("auth-section")?.querySelector("button")?.addEventListener("click", () => opsi.ke("../masuk.html"));
  $("user-section")?.querySelector("button")?.addEventListener("click", () => opsi.ke("gate-1.html"));
  if ($("ai-input")) { $("ai-input").disabled = true; $("ai-input").placeholder = "Asisten AI belum tersedia"; }
  if ($("ai-send-btn")) $("ai-send-btn").disabled = true;
  const warga = await klien.bacaWarga().catch(() => []);
  const nama = (id) => warga.find((w) => w.id === id)?.username || "Petani";
  const gaya = (node, css) => { node.style.cssText = css; return node; };
  const tombol = (teks, css, kerja) => {
    const b = gaya(el(dok, "button", { type: "button" }, teks), css);
    b.addEventListener("click", kerja);
    return b;
  };

  function popup(i) {
    const lapis = gaya(el(dok, "div", { id: "popup-ilmu" }), "position:fixed;inset:0;background:rgba(0,0,0,0.8);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;");
    const pesan = gaya(el(dok, "p", {}), "color:#f59e0b;font-size:0.8rem;text-align:center;");
    const jumlah = i.ilmu_dukungan?.length || 0;
    const vote = tombol("👍 Vote (" + jumlah + ")", "background:#f59e0b;border:none;padding:10px 20px;color:black;border-radius:8px;font-weight:bold;", async () => {
      if (!s) return opsi.ke("../masuk.html");
      vote.disabled = true;
      try {
        await klien.dukungIlmu(i.id);
        lapis.remove();
        await muat();
      } catch (e) {
        pesan.textContent = pesanDari(e);
        vote.disabled = false;
      }
    });
    const milikSendiri = s?.profile.id === i.pembuat_id;
    if (milikSendiri && i.tahap !== "baku") pesan.textContent = "Ilmu sendiri menunggu dukungan warga lain.";
    const kotak = gaya(el(dok, "div", {},
      gaya(el(dok, "div", {}, `ToFarmer-ilmu (${i.id.slice(0, 8)}) oleh @${nama(i.pembuat_id)}`), "text-align:center;font-size:0.7rem;color:#94a3b8;text-transform:uppercase;"),
      gaya(el(dok, "h2", {}, i.judul), "color:#16a34a;text-align:center;margin-bottom:1rem;"),
      gaya(el(dok, "p", {}, i.proses), "color:#cbd5e1;white-space:pre-line;line-height:1.6;font-size:0.95rem;overflow-y:auto;"),
      pesan,
      gaya(el(dok, "div", {}, i.tahap === "baku" || milikSendiri ? null : vote,
        tombol("Tutup", "background:#374151;border:none;padding:10px 30px;color:white;border-radius:8px;", () => lapis.remove())), "display:flex;gap:10px;justify-content:center;margin-top:1rem;")),
      "background:#1e293b;padding:2rem;border-radius:1rem;width:90%;max-width:500px;border:1px solid #374151;color:white;text-align:left;max-height:90vh;display:flex;flex-direction:column;");
    lapis.append(kotak);
    dok.body.append(lapis);
  }

  function isiKartu(id, daftar, lencana) {
    const kartu = $(id);
    if (!kartu) return;
    const judul = kartu.querySelector("h3");
    const baris = daftar.map((i) => {
      const buka = tombol("", "flex:1;padding:12px;background:#1e293b;border:1px solid #334155;color:#e2e8f0;border-radius:10px;text-align:left;", () => popup(i));
      buka.append(el(dok, "strong", {}, i.judul), el(dok, "br"), gaya(el(dok, "span", {}, "● " + lencana), "font-size:0.7rem;color:#f59e0b;"));
      const bagi = tombol("Share🔗", "background:#16a34a;border:none;padding:0 15px;color:white;border-radius:10px;", async () => {
        const tautan = dok.defaultView.location.href.split("?")[0] + "?ilmu=" + i.id;
        try { await dok.defaultView.navigator.clipboard.writeText(tautan); bagi.textContent = "Tersalin ✓"; } catch { bagi.textContent = tautan; }
      });
      return gaya(el(dok, "div", {}, buka, bagi), "display:flex;gap:8px;margin:5px 0;align-items:stretch;width:100%;");
    });
    kartu.replaceChildren(judul, ...(baris.length ? baris : [gaya(el(dok, "p", {}, "Belum ada data."), "color:#64748b;padding:10px;")]));
  }

  async function muat() {
    const semua = await klien.bacaIlmu();
    isiKartu("card-approve", semua.filter((i) => i.tahap !== "baku"), "Butuh Persetujuan");
    isiKartu("card-galeri", semua.filter((i) => i.tahap === "baku"), "Ilmu Baku");
    return semua;
  }
  const semua = await muat();
  const dicari = new URLSearchParams(dok.defaultView.location.search).get("ilmu");
  const bagian = semua.find((i) => i.id === dicari);
  if (bagian) popup(bagian);

  if (s && $("container-misi")) {
    try {
      const draf = await klien.drafBaca();
      $("container-misi").replaceChildren(draf
        ? tombol("➔ " + (draf.progres_data.judul_eksperimen || "Misi Berjalan"), "width:100%;margin:5px 0;padding:12px;background:#334155;color:white;border:none;border-radius:10px;", () => opsi.ke(["gate-1.html", "gate-2.html", "gate-3.html"][Math.min(draf.gate_selesai, 2)]))
        : gaya(el(dok, "p", {}, "Tidak ada misi."), "color:#64748b;"));
    } catch { /* fungsi aksi belum di-deploy ulang */ }
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
