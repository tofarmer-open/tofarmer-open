// Panel ⚙️ Pengaturan Profil, mengikuti susunan versi live.
import { jalankan } from "./halaman-umum.js";
import { pesanDari, tampilPesan } from "./tampilan.js";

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
  $("btn-pengaturan").addEventListener("click", () => $("panel-atur").classList.remove("sembunyi"));
  $("tutup-atur").addEventListener("click", () => $("panel-atur").classList.add("sembunyi"));
  $("simpan-bio").addEventListener("click", (e) => jalankanAksi(e.target, async () => {
    await klien.ubahProfil({ bio: $("isi-bio").value.trim(), email: $("isi-email").value.trim(), no_hp: $("isi-hp").value.trim() });
    dok.defaultView.location.reload();
  }));
  $("simpan-pin").addEventListener("click", (e) => jalankanAksi(e.target, async () => {
    await klien.gantiPin($("pin-lama").value, $("pin-baru").value);
    $("pin-lama").value = $("pin-baru").value = "";
    tampilPesan(dok, $("pesan-atur"), "PIN sudah diganti.");
  }));
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
