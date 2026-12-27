// Lonceng pemberitahuan di halaman profil sendiri. Status "dibaca" disimpan di browser ini.
import { jalankan } from "./halaman-umum.js";
import { el } from "./tampilan.js";

const TIGA_HARI = 3 * 24 * 60 * 60 * 1000; // versi live menganggap yang lebih lama sudah dibaca

export async function mulai(dok, klien) {
  const s = klien.sesi();
  const lonceng = dok.getElementById("btn-lonceng");
  const nama = new URLSearchParams(dok.defaultView.location.search).get("u");
  if (!s || !lonceng || (nama && nama.toLowerCase() !== s.profile.username.toLowerCase())) return;
  const simpanan = dok.defaultView.localStorage;
  const kunci = "notif_dibaca_" + s.profile.id;
  const dibaca = () => Math.max(Number(simpanan.getItem(kunci)) || 0, Date.now() - TIGA_HARI);
  const kotak = dok.getElementById("box-notif");
  const lencana = dok.getElementById("badge-notif");
  let daftar = [];
  let warga = [];
  function gambar() {
    const batas = dibaca();
    const baru = daftar.filter((n) => new Date(n.dibuat) > batas).length;
    lencana.textContent = String(baru);
    lencana.classList.toggle("sembunyi", !baru);
    const isi = daftar.map((n) => el(dok, "a", { kelas: new Date(n.dibuat) > batas ? "item-notif baru" : "item-notif", href: "index-utama.html" },
      el(dok, "b", {}, "@" + (warga.find((w) => w.id === n.oleh)?.username || "warga") + " "), n.pesan,
      el(dok, "small", {}, new Date(n.dibuat).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }))));
    dok.getElementById("list-notif").replaceChildren(...(isi.length ? isi : [el(dok, "p", { kelas: "belum" }, "Belum ada pemberitahuan baru.")]));
  }
  async function muat() {
    [daftar, warga] = await Promise.all([klien.bacaAktivitas(s.profile.id), klien.bacaWarga().catch(() => [])]);
    gambar();
  }
  lonceng.disabled = false;
  lonceng.title = "Pemberitahuan";
  lonceng.setAttribute("aria-label", "Pemberitahuan");
  lonceng.addEventListener("click", () => {
    kotak.classList.toggle("sembunyi");
    if (!kotak.classList.contains("sembunyi")) muat();
  });
  dok.getElementById("btn-tandai-baca").addEventListener("click", () => {
    simpanan.setItem(kunci, String(Date.now()));
    gambar();
  });
  await muat();
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
