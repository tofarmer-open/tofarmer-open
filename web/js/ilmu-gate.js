// Gate 1 sampai 3 Sumbang Ilmu. Draf disimpan per akun lewat fungsi aksi.
import { jalankan } from "./halaman-umum.js";
import { pesanDari, tampilPesan } from "./tampilan.js";
import { ISIAN, kalimatBaku, rakitIlmu } from "./ilmu-pola.js";

const PILAR = { ladang: 1, alat: 2, jualan: 3, konten: 4, keuangan: 5, digital: 5, caracara: 5, refleksi: 5 };

export async function mulai(dok, klien, opsi) {
  const $ = (id) => dok.getElementById(id);
  if (!klien.sesi()) return opsi.ke("../masuk.html");
  const lapor = (t) => tampilPesan(dok, $("pesan"), t, true);
  let draf;
  try {
    draf = (await klien.drafBaca()) || { progres_data: {}, gate_selesai: 0 };
  } catch (e) {
    return lapor(pesanDari(e)); // jangan lanjut: menyimpan sekarang bisa menimpa draf lama
  }
  const d = draf.progres_data;
  const simpan = async (gate, lanjut) => {
    try {
      await klien.simpanDraf(d, Math.max(draf.gate_selesai, gate));
      opsi.ke(lanjut);
    } catch (e) {
      lapor(pesanDari(e));
    }
  };

  if ($("input-judul")) {
    const judul = $("input-judul");
    const lanjut = dok.querySelector(".btn-lanjut");
    const tombol = [...dok.querySelectorAll(".category-btn")];
    d.micro_inputs ||= {};
    const periksa = () => {
      const panjang = judul.value.trim().length;
      const siap = !!d.pilar_bidang && panjang >= 20;
      $("garis-progres").style.width = Math.min((panjang / 20) * 100, 100) + "%";
      $("garis-progres").style.background = panjang >= 20 ? "#22c55e" : "#ef4444";
      $("pesan-sensor").textContent = panjang < 20 ? `Kurang ${20 - panjang} huruf lagi...` : d.pilar_bidang ? "Judul sudah cukup ✓" : "Pilih dulu salah satu bidang di atas.";
      lanjut.classList.toggle("active", siap);
      lanjut.textContent = siap ? "🔓 KUNCI FONDASI & MAJU KE GATE 2" : "🔒 GERBANG TERKUNCI";
    };
    const isiMikro = () => {
      $("micro-inputs-container").replaceChildren(...(ISIAN[d.pilar_bidang] || []).slice(1).map((f) => { // isian pertama ("Judul?") diisi dari judul di atas
        const bungkus = dok.createElement("div");
        bungkus.className = "mb-4";
        const label = dok.createElement("label");
        label.textContent = f.label;
        label.style.cssText = "font-size:12px;color:#9ca3af;";
        const input = dok.createElement("input");
        input.className = "micro-input";
        input.placeholder = "Masukkan " + f.label + "...";
        input.maxLength = 300;
        input.value = d.micro_inputs[f.id] || "";
        input.style.cssText = "width:100%;background:#111827;border:1px solid #374151;padding:12px;border-radius:8px;color:white;";
        input.addEventListener("input", () => { d.micro_inputs[f.id] = input.value; });
        bungkus.append(label, input);
        return bungkus;
      }));
    };
    judul.maxLength = 140;
    judul.value = d.judul_eksperimen || "";
    tombol.forEach((b) => {
      b.classList.toggle("active", b.dataset.value === d.pilar_bidang);
      b.addEventListener("click", () => {
        tombol.forEach((x) => x.classList.toggle("active", x === b));
        d.pilar_bidang = b.dataset.value;
        isiMikro();
        periksa();
      });
    });
    judul.addEventListener("input", periksa);
    lanjut.addEventListener("click", () => {
      if (!lanjut.classList.contains("active")) return;
      d.judul_eksperimen = judul.value.trim();
      d.micro_inputs[ISIAN[d.pilar_bidang][0].id] = d.judul_eksperimen;
      d.kalimat_baku_compiled = kalimatBaku(d.pilar_bidang, d.micro_inputs);
      simpan(1, "gate-2.html");
    });
    isiMikro();
    periksa();
  }

  if ($("taktik")) {
    if (!d.judul_eksperimen) return opsi.ke("gate-1.html");
    const kolom = ["taktik", "baseline", "target"];
    const h = (d.gate_2_hipotesis ||= {});
    for (const [judulBaris, isi] of [["Judul", d.judul_eksperimen], ["Bidang", { ladang: "Ilmu Ladang", alat: "Bikin Alat", jualan: "Ilmu Jualan", konten: "Ngonten & Sosial", keuangan: "Keuangan", digital: "Ilmu Digital", caracara: "Cara-cara", refleksi: "Refleksi" }[d.pilar_bidang]], ...ISIAN[d.pilar_bidang].slice(1).map((f) => [f.label.replace(/\?$/, ""), d.micro_inputs?.[f.id]])]) {
      const p = dok.createElement("p");
      p.textContent = judulBaris + ": " + (isi || "-");
      $("isi-ringkasan").append(p);
    }
    const lanjut = $("btn-lanjut");
    const periksa = () => {
      const siap = kolom.every((k) => $(k).value.trim());
      lanjut.disabled = !siap;
      lanjut.style.opacity = siap ? "1" : "0.5";
      lanjut.textContent = siap ? "🔓 KUNCI & MAJU KE GATE 3" : "🔒 KUNCI & MAJU KE GATE 3";
    };
    kolom.forEach((k) => {
      $(k).maxLength = k === "taktik" ? 2500 : 800;
      $(k).value = h[k] || "";
      $(k).addEventListener("input", () => { h[k] = $(k).value; periksa(); });
      if ($("ai-" + k)) $("ai-" + k).style.display = "none"; // tanpa AI, kotak dan tombol Mbah Eko disembunyikan
    });
    dok.querySelectorAll("#gate-2-form button").forEach((b) => { b.style.display = "none"; });
    $("btn-kembali").addEventListener("click", () => opsi.ke("gate-1.html"));
    lanjut.addEventListener("click", () => simpan(2, "gate-3.html"));
    periksa();
  }

  if ($("ai-text-output")) {
    if (draf.gate_selesai < 2) return opsi.ke("gate-1.html");
    const hasil = $("ai-text-output");
    const [kembali, profil] = [...dok.querySelectorAll("button")].filter((b) => b.id !== "btn-save-ilmu");
    kembali?.addEventListener("click", () => opsi.ke("gate-2.html"));
    profil?.addEventListener("click", () => opsi.ke("../profile.html"));
    hasil.maxLength = 5000;
    hasil.value = rakitIlmu(d);
    const b = dok.querySelector("p b")?.parentElement;
    if (b) b.textContent = "Teks di bawah dirakit dari jawabanmu. Baca ulang, betulkan bila perlu, lalu publikasikan.";
    $("btn-save-ilmu").addEventListener("click", async () => {
      if (!hasil.value.trim()) return lapor("Hasil ilmu kosong!");
      $("btn-save-ilmu").disabled = true;
      try {
        await klien.ajukanIlmu(d.judul_eksperimen, hasil.value.trim(), PILAR[d.pilar_bidang] || null);
      } catch (e) {
        $("btn-save-ilmu").disabled = false;
        return lapor(pesanDari(e));
      }
      await klien.hapusDraf().catch(() => {});
      opsi.ke("dashboard.html");
    });
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined" && !window.__UJI__) jalankan(mulai);
