// Kotak pesan warga di halaman profil sendiri, susunannya mengikuti versi live.
import { jalankan } from "./halaman-umum.js";
import { el, pesanDari, tampilPesan } from "./tampilan.js";

export async function mulai(dok, klien) {
  const s = klien.sesi();
  const $ = (id) => dok.getElementById(id);
  const nama = new URLSearchParams(dok.defaultView.location.search).get("u");
  if (!s || !$("btn-pesan") || (nama && nama.toLowerCase() !== s.profile.username.toLowerCase())) return;
  let warga = [];
  let pesan = [];
  const lencana = (n) => {
    $("badge-pesan").textContent = n > 9 ? "9+" : String(n);
    $("badge-pesan").classList.toggle("sembunyi", !n);
  };
  const lapor = (e) => tampilPesan(dok, $("status-pesan"), pesanDari(e), true);
  function gambar(adaLagi) {
    const baris = [...pesan].reverse().map((p) => {
      const saya = p.pengirim_id === s.profile.id;
      const lawan = warga.find((w) => w.id === (saya ? p.penerima_id : p.pengirim_id))?.username || "warga";
      return el(dok, "div", { kelas: saya ? "gelembung saya" : "gelembung" },
        el(dok, "b", {}, saya ? "ke @" + lawan : "@" + lawan), el(dok, "div", {}, p.isi_pesan),
        el(dok, "small", {}, new Date(p.dibuat).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })));
    });
    if (adaLagi) {
      const lagi = el(dok, "button", { type: "button", kelas: "muat-lama" }, "⬆ Muat pesan sebelumnya");
      lagi.addEventListener("click", () => muat(pesan.length).catch(lapor));
      baris.unshift(lagi);
    }
    $("daftarPesan").replaceChildren(...(baris.length ? baris : [el(dok, "p", { kelas: "belum" }, "Belum ada pesan.")]));
  }
  async function muat(lewati = 0) {
    const r = await klien.pesanDaftar(lewati);
    pesan = lewati ? pesan.concat(r.pesan) : r.pesan;
    lencana(r.belum);
    gambar(r.pesan.length === 20);
    return r;
  }
  $("btn-pesan").disabled = false;
  $("btn-pesan").title = "Pesan Warga";
  $("btn-pesan").setAttribute("aria-label", "Pesan Warga");
  $("btn-pesan").addEventListener("click", async () => {
    $("inboxModal").classList.remove("sembunyi");
    try {
      warga = await klien.bacaWarga();
      await muat();
      $("daftarPesan").scrollTop = $("daftarPesan").scrollHeight;
      await klien.pesanDibaca();
      lencana(0);
    } catch (e) {
      lapor(e);
    }
  });
  $("tutup-pesan").addEventListener("click", () => $("inboxModal").classList.add("sembunyi"));
  $("kirim-pesan").addEventListener("click", async (e) => {
    const tujuan = $("targetUsernameInput").value.trim();
    const isi = $("pesanBaruText").value.trim();
    if (!tujuan || !isi) return tampilPesan(dok, $("status-pesan"), "Username dan pesan jangan dikosongkan ya!", true);
    e.target.disabled = true;
    try {
      await klien.pesanKirim(tujuan, isi);
      $("pesanBaruText").value = "";
      tampilPesan(dok, $("status-pesan"), "Pesan berhasil dikirim ke @" + tujuan.replace(/^@/, ""));
      await muat();
    } catch (err) {
      lapor(err);
    } finally {
      e.target.disabled = false;
    }
  });
  try {
    lencana((await klien.pesanDaftar(0)).belum);
  } catch { /* fungsi aksi belum di-deploy ulang: lonceng dan halaman tetap jalan */ }
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
