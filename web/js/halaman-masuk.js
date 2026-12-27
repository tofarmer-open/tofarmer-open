import { jalankan } from "./halaman-umum.js";
import { tampilPesan, pesanDari } from "./tampilan.js";

const RE_NAMA = /^[A-Za-z0-9_.-]{3,32}$/;
const RE_PIN = /^\d{6}$/;

export async function mulai(dok, klien, opsi = {}) {
  const ke = opsi.ke || ((u) => dok.defaultView.location.assign(u));
  const pesan = dok.getElementById("pesan");
  const sesi = klien.sesi();
  if (sesi) tampilPesan(dok, pesan, `Kamu sudah masuk sebagai ${sesi.profile.username}.`);

  function pasang(idForm, aksi, periksa) {
    const form = dok.getElementById(idForm);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const nilai = Object.fromEntries([...form.elements].filter((x) => x.name).map((x) => [x.name, x.value]));
      const masalah = periksa(nilai);
      if (masalah) return tampilPesan(dok, pesan, masalah, true);
      const tombol = form.querySelector("button[type=submit]");
      tombol.disabled = true;
      try {
        await aksi(nilai);
        ke("index-utama.html");
      } catch (e) {
        tampilPesan(dok, pesan, pesanDari(e), true);
        tombol.disabled = false;
      }
    });
  }

  pasang("form-login", (n) => klien.login(n.username.trim(), n.pin), (n) => {
    if (!RE_NAMA.test(n.username.trim())) return "Nama pengguna tidak valid.";
    if (!RE_PIN.test(n.pin)) return "PIN harus 6 digit angka.";
    return null;
  });
  pasang("form-daftar", (n) => klien.daftar(n.username.trim(), n.pin), (n) => {
    if (!RE_NAMA.test(n.username.trim())) return "Nama pengguna 3 sampai 32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.";
    if (!RE_PIN.test(n.pin)) return "PIN harus 6 digit angka.";
    if (n.pin !== n.pin2) return "Kedua PIN tidak sama.";
    return null;
  });
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
