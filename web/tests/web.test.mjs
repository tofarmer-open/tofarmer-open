// Uji klien web: perpustakaan klien, tiga halaman (jsdom), keamanan tampilan, dan kontras tema.
// Jalankan:  cd web && npm install && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { buatKlien, GalatKlien, PESAN } from "../js/klien.js";
import { mulai as mulaiBeranda } from "../js/halaman-beranda.js";
import { mulai as mulaiMasuk } from "../js/halaman-masuk.js";
import { mulai as mulaiKirim } from "../js/halaman-kirim.js";
import { pasangTema } from "../js/halaman-umum.js";

const WEB = path.resolve(import.meta.dirname, "..");
const AKAR = path.resolve(WEB, "..");
const NOW = Date.UTC(2026, 11, 8, 8, 0, 0);
const CONFIG = { supabaseUrl: "https://proyek.supabase.co", anonKey: "anon-uji", namaKomunitas: "Kebun Uji" };
const P1 = "00000000-0000-4000-8000-000000000001";
const P2 = "00000000-0000-4000-8000-000000000002";
const TOKEN = "v1.4102444800." + "a".repeat(64);

function penyimpananPalsu() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}
function masukkanSesi(p, id = P1, username = "ani") {
  p.setItem("tofarmer.sesi", JSON.stringify({ profile: { id, username, role: "anggota" }, token: TOKEN, exp: 4102444800 }));
}
// Fetch palsu: rute = [[regex, async ({url, badan}) => ({status, json})]]
function fetchPalsu(rute) {
  const panggilan = [];
  const f = async (url, opsi = {}) => {
    const badan = opsi.body ? JSON.parse(opsi.body) : null;
    panggilan.push({ url: String(url), opsi, badan });
    for (const [pola, tangani] of rute) {
      if (pola.test(String(url))) {
        const r = await tangani({ url: String(url), badan });
        return { ok: r.status < 400, status: r.status, json: async () => r.json };
      }
    }
    throw new Error("rute tidak ada: " + url);
  };
  return { f, panggilan };
}
const tunggu = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); };
function halaman(nama) {
  const dom = new JSDOM(fs.readFileSync(path.join(WEB, nama), "utf8"), { url: "https://tofarmer.test/" + nama });
  dom.window.confirm = () => true;
  return dom;
}
const aksiContoh = (o = {}) => ({ id: 1, profile_id: P1, pilar_aksi: 3, judul_aksi: "Tanam jagung", deskripsi_proses: "langkah satu", media_url: null, sruput_count: 2, cangkul_count: 1, dibuat: new Date(NOW - 3600e3).toISOString(), ...o });
function ruteFeed(baris, { komentar = [] } = {}) {
  return [
    [/\/rest\/v1\/contributions\?/, async () => ({ status: 200, json: baris })],
    [/\/rest\/v1\/profil_publik\?/, async () => ({ status: 200, json: [{ id: P1, username: "ani", avatar_url: null }, { id: P2, username: "budi", avatar_url: null }] })],
    [/\/rest\/v1\/comments\?/, async () => ({ status: 200, json: komentar })],
  ];
}
function siapkanKlien(rute, { sesiSah = false, id = P1 } = {}) {
  const p = penyimpananPalsu();
  if (sesiSah) masukkanSesi(p, id);
  const { f, panggilan } = fetchPalsu(rute);
  return { klien: buatKlien({ config: CONFIG, fetch: f, penyimpanan: p, sekarang: () => NOW }), p, panggilan };
}

// ---------- klien ----------
test("klien: konfigurasi divalidasi", () => {
  assert.throws(() => buatKlien({ config: { supabaseUrl: "http://contoh.id", anonKey: "x" }, fetch: async () => {} }), /https/);
  assert.throws(() => buatKlien({ config: { supabaseUrl: "https://a.supabase.co/rest", anonKey: "x" }, fetch: async () => {} }));
  assert.throws(() => buatKlien({ config: { supabaseUrl: "https://a.supabase.co", anonKey: "" }, fetch: async () => {} }), /anonKey/);
  assert.doesNotThrow(() => buatKlien({ config: { supabaseUrl: "http://localhost:54321", anonKey: "x" }, fetch: async () => {} }));
  assert.doesNotThrow(() => buatKlien({ config: { supabaseUrl: "https://a.supabase.co/", anonKey: "x" }, fetch: async () => {} }));
});

test("klien: login memanggil vault dengan benar dan menyimpan sesi; keluar menghapusnya", async () => {
  const s = siapkanKlien([[/functions\/v1\/vault/, async () => ({ status: 200, json: { ok: true, profile: { id: P1, username: "ani", role: "anggota" }, session: { token: TOKEN, exp: 4102444800 } } })]]);
  const profil = await s.klien.login("ani", "123456");
  assert.equal(profil.username, "ani");
  const c = s.panggilan[0];
  assert.equal(c.url, "https://proyek.supabase.co/functions/v1/vault");
  assert.equal(c.opsi.method, "POST");
  assert.equal(c.opsi.headers.apikey, "anon-uji");
  assert.equal(c.opsi.headers.Authorization, undefined, "kunci non-JWT tidak dikirim sebagai Bearer");
  assert.deepEqual(c.badan, { action: "login", username: "ani", pin: "123456" });
  assert.equal(s.klien.sesi().token, TOKEN);
  s.klien.keluar();
  assert.equal(s.klien.sesi(), null);
});

test("klien: kunci publishable hanya lewat apikey; kunci JWT lama juga lewat Authorization", async () => {
  for (const [kunci, bearer] of [["sb_publishable_abc", false], ["eyJhbGciOi.payload.sig", true]]) {
    const { f, panggilan } = fetchPalsu([[/.*/, async () => ({ status: 200, json: [] })]]);
    const k = buatKlien({ config: { ...CONFIG, anonKey: kunci }, fetch: f, penyimpanan: penyimpananPalsu(), sekarang: () => NOW });
    await k.bacaFeed({ batas: 1 });
    assert.equal(panggilan[0].opsi.headers.apikey, kunci);
    assert.equal("Authorization" in panggilan[0].opsi.headers, bearer, kunci);
  }
});

test("klien: sesi kedaluwarsa atau rusak dibuang", () => {
  const p = penyimpananPalsu();
  const k = buatKlien({ config: CONFIG, fetch: async () => {}, penyimpanan: p, sekarang: () => NOW });
  p.setItem("tofarmer.sesi", JSON.stringify({ profile: { id: P1 }, token: TOKEN, exp: 1000 }));
  assert.equal(k.sesi(), null);
  assert.equal(p.getItem("tofarmer.sesi"), null);
  p.setItem("tofarmer.sesi", "{rusak");
  assert.equal(k.sesi(), null);
  p.setItem("tofarmer.sesi", JSON.stringify({ profile: { id: "bukan-uuid" }, token: TOKEN, exp: 4102444800 }));
  assert.equal(k.sesi(), null);
});

test("klien: penulisan mengirim profile_id dan token dari sesi, bukan dari pemanggil", async () => {
  const s = siapkanKlien([[/functions\/v1\/aksi/, async () => ({ status: 200, json: { ok: true, hasil: "dibuat" } })]], { sesiSah: true });
  await s.klien.reaksi(5, "sruput");
  assert.deepEqual(s.panggilan[0].badan, { action: "reaksi", jenis: "aksi", konten_id: 5, tipe: "sruput", profile_id: P1, token: TOKEN });
  const k2 = siapkanKlien([]);
  await assert.rejects(() => k2.klien.kirimAksi({ pilar_aksi: 1, judul_aksi: "x" }), (e) => e instanceof GalatKlien && e.kode === "belum_masuk");
  assert.equal(k2.panggilan.length, 0, "tanpa sesi tidak ada permintaan jaringan");
});

test("klien: galat server dipetakan; sesi_tidak_valid menghapus sesi; jaringan putus ditangani", async () => {
  const s = siapkanKlien([[/functions\/v1\/aksi/, async () => ({ status: 401, json: { ok: false, error: "sesi_tidak_valid" } })]], { sesiSah: true });
  await assert.rejects(() => s.klien.hapusAksi(1), (e) => e.kode === "sesi_tidak_valid" && /masuk lagi/i.test(e.pesan));
  assert.equal(s.klien.sesi(), null, "sesi dibersihkan");
  const t = siapkanKlien([[/vault/, async () => ({ status: 429, json: { ok: false, error: "terkunci", coba_lagi_menit: 12 } })]]);
  await assert.rejects(() => t.klien.login("ani", "123456"), (e) => e.kode === "terkunci" && e.pesan.includes("12 menit"));
  const u = siapkanKlien([[/vault/, async () => ({ status: 400, json: { ok: false, error: "pin_salah", sisa: 3 } })]]);
  await assert.rejects(() => u.klien.login("ani", "123456"), (e) => e.pesan.includes("Sisa percobaan: 3"));
  const putus = buatKlien({ config: CONFIG, fetch: async () => { throw new TypeError("gagal"); }, penyimpanan: penyimpananPalsu() });
  await assert.rejects(() => putus.login("ani", "123456"), (e) => e.kode === "galat_jaringan");
  const rusak = buatKlien({ config: CONFIG, fetch: async () => ({ ok: false, status: 502, json: async () => { throw new Error("bukan json"); } }), penyimpanan: penyimpananPalsu() });
  await assert.rejects(() => rusak.login("ani", "123456"), (e) => e.kode === "galat_server");
});

test("klien: bacaFeed menyusun alamat PostgREST, menempelkan penulis, dan menolak id tidak sah", async () => {
  const s = siapkanKlien(ruteFeed([aksiContoh(), aksiContoh({ id: 2, profile_id: "bukan-uuid'),delete" })]));
  const baris = await s.klien.bacaFeed({ batas: 5, sebelum: "2026-12-08T07:00:00+00:00" });
  assert.match(s.panggilan[0].url, /contributions\?select=.*order=dibuat\.desc&limit=5&dibuat=lt\.2026-12-08T07%3A00%3A00%2B00%3A00$/);
  assert.equal(s.panggilan[0].opsi.headers.apikey, "anon-uji");
  assert.match(s.panggilan[1].url, new RegExp(`profil_publik\\?select=id,username,avatar_url&id=in\\.\\(${P1}\\)$`), "hanya uuid sah masuk ke filter");
  assert.equal(baris[0].penulis.username, "ani");
  assert.equal(baris[1].penulis.username, "anggota", "penulis tak dikenal diberi nama netral");
  for (const b of [0, 51, 1.5, "5", null]) await assert.rejects(() => s.klien.bacaFeed({ batas: b }), (e) => e.kode === "id_tidak_valid");
  await assert.rejects(() => s.klien.bacaKomentar("1; drop"), (e) => e.kode === "id_tidak_valid");
});

test("klien: semua kode galat yang dapat dikirim backend punya pesan Indonesia", () => {
  const berkas = ["core/functions/vault/logic.ts", "core/functions/aksi/logic.ts", "core/functions/_bersama/http.ts", "core/functions/vault/index.ts", "core/functions/aksi/index.ts"];
  const kode = new Set();
  for (const b of berkas) {
    const t = fs.readFileSync(path.join(AKAR, b), "utf8");
    for (const m of t.matchAll(/gagal\("([a-z_]+)"/g)) kode.add(m[1]);
    for (const m of t.matchAll(/error: "([a-z_]+)"/g)) kode.add(m[1]);
    for (const m of t.matchAll(/^\s+([a-z_]+): [45]\d\d,?$/gm)) kode.add(m[1]);
  }
  assert.ok(kode.size >= 30, "pemindaian kode galat menemukan cukup banyak: " + kode.size);
  for (const wajib of ["sesi_tidak_valid", "terkunci", "pin_salah", "username_dipakai", "tidak_ditemukan"]) assert.ok(kode.has(wajib), "pemindai harus menemukan " + wajib);
  const tanpaPesan = [...kode].filter((k) => !(k in PESAN) && !["konfigurasi_server"].includes(k));
  assert.deepEqual(tanpaPesan, [], "kode tanpa pesan: " + tanpaPesan.join(", "));
});

// ---------- keamanan dan aksesibilitas HTML ----------
test("HTML: lang id, CSP, tanpa skrip atau gaya inline, tanpa handler inline, skrip modul dari asal sendiri", () => {
  for (const nama of ["index-utama.html", "profile.html", "masuk.html", "kirim.html"]) {
    const t = fs.readFileSync(path.join(WEB, nama), "utf8");
    assert.match(t, /<html lang="id"(?:\s[^>]*)?>/, nama);
    assert.match(t, /Content-Security-Policy[^>]*script-src 'self'/, nama);
    assert.match(t, /default-src 'none'/, nama);
    assert.ok(!/<script(?![^>]*\bsrc=)/i.test(t), nama + ": ada skrip inline");
    assert.ok(!/\son[a-z]+\s*=/i.test(t), nama + ": ada handler inline");
    assert.ok(!/\sstyle\s*=/i.test(t), nama + ": ada gaya inline");
    assert.ok(!/<script[^>]*src="https?:/i.test(t), nama + ": skrip dari luar");
    assert.ok(!/unsafe-inline|unsafe-eval/.test(t), nama);
    const dom = new JSDOM(t);
    for (const i of dom.window.document.querySelectorAll("input,select,textarea")) {
      assert.ok(dom.window.document.querySelector(`label[for="${i.id}"]`), `${nama}: ${i.id} tanpa label`);
    }
  }
});

test("tema: kontras WCAG AA pada versi terang dan gelap", () => {
  const css = fs.readFileSync(path.join(WEB, "css/tema.css"), "utf8");

  const blok = (selector) => {
    const i = css.indexOf(selector);
    assert.notEqual(i, -1, `selector tidak ditemukan: ${selector}`);
    const awal = css.indexOf("{", i);
    const akhir = css.indexOf("}", awal);
    return Object.fromEntries(
      [...css.slice(awal, akhir).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)]
        .map((m) => [m[1], m[2].trim()])
    );
  };

  const terang = blok(":root {");
  const gelap = { ...terang, ...blok(':root[data-tema="gelap"] {') };

  const warna = (palet, nama, jejak = new Set()) => {
    const nilai = palet[nama];
    assert.ok(nilai, `token --${nama} tidak ditemukan`);
    const referensi = nilai.match(/^var\((--[a-z0-9-]+)\)$/);
    if (referensi) {
      const kunci = referensi[1].slice(2);
      assert.ok(!jejak.has(kunci), `referensi melingkar: ${kunci}`);
      jejak.add(kunci);
      return warna(palet, kunci, jejak);
    }
    assert.match(nilai, /^#[0-9a-fA-F]{6}$/, `warna --${nama} tidak valid`);
    return nilai;
  };

  const lum = (h) => {
    const c = [1, 3, 5].map((i) =>
      parseInt(h.slice(i, i + 2), 16) / 255
    ).map((v) =>
      v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    );
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };

  const rasio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((a, b) => b - a);
    return (x + 0.05) / (y + 0.05);
  };

  const pasangan = [
    ["teks", "latar"], ["teks", "latar-2"], ["teks", "panel"],
    ["teks-redup", "panel"], ["teks-redup", "latar"],
    ["merek", "panel"], ["merek-teks", "merek"], ["aksen", "panel"],
    ["bahaya", "panel"], ["bahaya", "sorot"], ["teks", "sorot"],
  ];

  for (const [nama, palet] of [["terang", terang], ["gelap", gelap]]) {
    for (const [a, b] of pasangan) {
      const hasil = rasio(warna(palet, a), warna(palet, b));
      assert.ok(hasil >= 4.5,
        `${nama}: ${a} di atas ${b} = ${hasil.toFixed(2)}`);
    }
    const fokus = rasio(warna(palet, "fokus"), warna(palet, "panel"));
    assert.ok(fokus >= 3, `${nama}: indikator fokus = ${fokus.toFixed(2)}`);
  }
});

test("tema: otomatis mengikuti default halaman, pilihan manual dan penyimpanan", () => {
  const p = penyimpananPalsu();
  const dok = halaman("index-utama.html").window.document;

  pasangTema(dok, p, "otomatis");
  const tombol = dok.getElementById("tombol-tema");

  assert.equal(dok.documentElement.getAttribute("data-tema"), "terang");

  tombol.click();
  assert.equal(dok.documentElement.getAttribute("data-tema"), "terang");
  assert.equal(p.getItem("tofarmer.tema"), "terang");

  tombol.click();
  assert.equal(dok.documentElement.getAttribute("data-tema"), "gelap");

  tombol.click();
  assert.equal(dok.documentElement.getAttribute("data-tema"), "terang");
  assert.equal(p.getItem("tofarmer.tema"), "otomatis");

  p.setItem("tofarmer.tema", "gelap");
  const dok2 = halaman("index-utama.html").window.document;
  pasangTema(dok2, p);
  assert.equal(dok2.documentElement.getAttribute("data-tema"), "gelap");

  const dokGelap = halaman("index-utama.html").window.document;
  dokGelap.documentElement.setAttribute("data-tema-default", "gelap");
  pasangTema(dokGelap, penyimpananPalsu());
  assert.equal(
    dokGelap.documentElement.getAttribute("data-tema"),
    "gelap",
    "mode otomatis mengikuti default halaman gelap"
  );

  const dokInvalid = halaman("index-utama.html").window.document;
  pasangTema(dokInvalid, penyimpananPalsu(), "nilai-aneh");
  assert.equal(
    dokInvalid.documentElement.getAttribute("data-tema"),
    "terang",
    "default tidak valid kembali ke terang"
  );
});

// ---------- beranda ----------
test("beranda (belum masuk): memuat aksi, tombol reaksi nonaktif, tautan masuk", async () => {
  const { klien } = siapkanKlien(ruteFeed([aksiContoh(), aksiContoh({ id: 2, profile_id: P2, judul_aksi: "Pupuk kandang", sruput_count: 0, cangkul_count: 0 })]));
  const dok = halaman("index-utama.html").window.document;
  await mulaiBeranda(dok, klien, { config: CONFIG, sekarang: () => NOW });
  assert.equal(dok.getElementById("nama-situs").textContent, "Kebun Uji");
  assert.equal(dok.querySelectorAll("article").length, 2);
  assert.match(dok.querySelector("article").textContent, /Tanam jagung/);
  assert.match(dok.querySelector("#daftar-aksi article .penulis").textContent, /^@/);
  assert.ok([...dok.querySelectorAll("[data-reaksi]")].every((b) => b.disabled));
  assert.equal(dok.querySelector("#menu a").getAttribute("href"), "masuk.html");
  assert.equal(dok.querySelector("[data-hapus]"), null);
});

test("beranda: isi buatan pengguna tidak pernah menjadi elemen (XSS)", async () => {
  const jahat = aksiContoh({ judul_aksi: "<img src=x onerror=alert(1)>", deskripsi_proses: "<script>window.pwned=1</script><b>tebal</b>", media_url: "javascript:alert(1)" });
  const s = siapkanKlien([
    [/contributions\?/, async () => ({ status: 200, json: [jahat] })],
    [/profil_publik\?/, async () => ({ status: 200, json: [{ id: P1, username: "<svg onload=alert(2)>", avatar_url: null }] })],
    [/comments\?/, async () => ({ status: 200, json: [{ id: 1, profile_id: P1, isi: "<iframe src=//jahat.id></iframe>", dibuat: new Date(NOW).toISOString() }] })],
  ]);
  const win = halaman("index-utama.html").window;
  const dok = win.document;
  await mulaiBeranda(dok, s.klien, { config: CONFIG, sekarang: () => NOW });
  dok.querySelector("[data-komentar]").click();
  await tunggu();
  const daftar = dok.getElementById("daftar-aksi");
  assert.equal(daftar.querySelectorAll("img:not(.bulat), script, b, svg, iframe, a[href^=javascript]").length, 0);
  assert.equal(win.pwned, undefined);
  assert.ok(daftar.textContent.includes("<img src=x onerror=alert(1)>"), "tampil sebagai teks");
  assert.ok(daftar.textContent.includes("<svg onload=alert(2)>"));
  assert.ok(daftar.textContent.includes("<iframe src=//jahat.id></iframe>"));
});

test("beranda: gambar hanya dari https, dengan atribut aman", async () => {
  const { klien } = siapkanKlien(ruteFeed([aksiContoh({ media_url: "https://contoh.id/a.jpg" }), aksiContoh({ id: 2, media_url: "http://contoh.id/b.jpg" }), aksiContoh({ id: 3, media_url: "data:image/png;base64,AAAA" })]));
  const dok = halaman("index-utama.html").window.document;
  await mulaiBeranda(dok, klien, { config: CONFIG });
  const gambar = dok.querySelectorAll("#daftar-aksi img:not(.bulat)");
  assert.equal(gambar.length, 1);
  assert.equal(gambar[0].getAttribute("src"), "https://contoh.id/a.jpg");
  assert.equal(gambar[0].getAttribute("referrerpolicy"), "no-referrer");
  assert.equal(gambar[0].getAttribute("loading"), "lazy");
  assert.ok(gambar[0].getAttribute("alt").includes("Tanam jagung"));
});

test("beranda (masuk): reaksi mengirim identitas dari sesi; hapus hanya pada aksi sendiri; keluar", async () => {
  const s = siapkanKlien([
    ...ruteFeed([aksiContoh(), aksiContoh({ id: 2, profile_id: P2, judul_aksi: "Milik Budi" })]),
    [/functions\/v1\/aksi/, async ({ badan }) => ({ status: 200, json: badan.action === "hapus" ? { ok: true, dihapus: true } : { ok: true, hasil: "dibuat" } })],
  ], { sesiSah: true });
  const dok = halaman("index-utama.html").window.document;
  let tujuan = null;
  await mulaiBeranda(dok, s.klien, { config: CONFIG, ke: (u) => { tujuan = u; } });
  assert.equal(dok.querySelectorAll("[data-hapus]").length, 1, "hanya satu aksi milik sendiri");
  assert.equal(dok.querySelector("article[data-aksi='2'] [data-hapus]"), null);
  assert.match(dok.getElementById("menu").textContent, /LOGOUT/);
  dok.querySelector("article[data-aksi='2'] [data-reaksi=cangkul]").click();
  await tunggu();
  const r = s.panggilan.find((c) => c.badan?.action === "reaksi");
  assert.deepEqual(r.badan, { action: "reaksi", jenis: "aksi", konten_id: 2, tipe: "cangkul", profile_id: P1, token: TOKEN });
  dok.querySelector("[data-hapus]").click();
  await tunggu();
  assert.deepEqual(s.panggilan.find((c) => c.badan?.action === "hapus").badan, { action: "hapus", id: 1, profile_id: P1, token: TOKEN });
  dok.defaultView.confirm = () => true; dok.getElementById("tombol-keluar").click();
  assert.equal(s.klien.sesi(), null);
  assert.equal(tujuan, "index.html");
});

test("beranda: komentar dimuat saat dibuka dan dikirim dengan sesi", async () => {
  const s = siapkanKlien([
    ...ruteFeed([aksiContoh()], { komentar: [{ id: 9, profile_id: P2, isi: "mantap", dibuat: new Date(NOW - 60e3).toISOString() }] }),
    [/functions\/v1\/aksi/, async () => ({ status: 200, json: { ok: true, komentar: { id: 10 } } })],
  ], { sesiSah: true });
  const dok = halaman("index-utama.html").window.document;
  await mulaiBeranda(dok, s.klien, { config: CONFIG, sekarang: () => NOW });
  const tombol = dok.querySelector("[data-komentar]");
  tombol.click();
  await tunggu();
  assert.equal(tombol.getAttribute("aria-expanded"), "true");
  assert.match(dok.querySelector(".komentar").textContent, /budi: mantap/);
  const isi = dok.querySelector("[data-isi-komentar]");
  isi.value = "  setuju  ";
  isi.form.dispatchEvent(new dok.defaultView.Event("submit", { cancelable: true }));
  await tunggu();
  assert.deepEqual(s.panggilan.find((c) => c.badan?.action === "komentar").badan, { action: "komentar", contribution_id: 1, isi: "  setuju  ", profile_id: P1, token: TOKEN });
});

test("beranda: sesi berakhir saat beraksi menampilkan pesan dan kembali ke tampilan tamu", async () => {
  const s = siapkanKlien([
    ...ruteFeed([aksiContoh()]),
    [/functions\/v1\/aksi/, async () => ({ status: 401, json: { ok: false, error: "sesi_tidak_valid" } })],
  ], { sesiSah: true });
  const dok = halaman("index-utama.html").window.document;
  await mulaiBeranda(dok, s.klien, { config: CONFIG });
  dok.querySelector("[data-reaksi=sruput]").click();
  await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /masuk lagi/i);
  assert.equal(s.klien.sesi(), null);
  assert.ok([...dok.querySelectorAll("[data-reaksi]")].every((b) => b.disabled), "tombol reaksi dinonaktifkan setelah muat ulang");
  assert.match(dok.getElementById("menu").textContent, /MASUK \/ DAFTAR/, "menu kembali ke tampilan tamu");
  assert.equal(dok.getElementById("tombol-keluar"), null);
});

test("beranda: daftar kosong dan galat baca ditampilkan", async () => {
  let dok = halaman("index-utama.html").window.document;
  await mulaiBeranda(dok, siapkanKlien(ruteFeed([])).klien, { config: CONFIG });
  assert.match(dok.getElementById("pesan").textContent, /Belum ada aksi/);
  dok = halaman("index-utama.html").window.document;
  await mulaiBeranda(dok, siapkanKlien([[/contributions/, async () => ({ status: 500, json: {} })]]).klien, { config: CONFIG });
  assert.match(dok.getElementById("pesan").textContent, /tidak dapat dimuat/i);
  assert.equal(dok.querySelector("#pesan .galat") !== null, true);
});

test("beranda: tombol muat lagi memakai kursor aksi terakhir", async () => {
  const banyak = Array.from({ length: 10 }, (_, i) => aksiContoh({ id: 100 - i, dibuat: new Date(NOW - i * 1000).toISOString() }));
  const s = siapkanKlien(ruteFeed(banyak));
  const dok = halaman("index-utama.html").window.document;
  await mulaiBeranda(dok, s.klien, { config: CONFIG });
  const lagi = dok.getElementById("muat-lagi");
  assert.equal(lagi.classList.contains("sembunyi"), false);
  lagi.click();
  await tunggu();
  const url = s.panggilan.filter((c) => /contributions\?/.test(c.url)).pop().url;
  assert.match(url, new RegExp("dibuat=lt\\." + encodeURIComponent(banyak[9].dibuat).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

// ---------- masuk ----------
test("masuk: validasi sisi klien mencegah permintaan; login berhasil mengalihkan ke beranda", async () => {
  const s = siapkanKlien([[/functions\/v1\/vault/, async ({ badan }) => badan.action === "login"
    ? { status: 200, json: { ok: true, profile: { id: P1, username: "ani", role: "anggota" }, session: { token: TOKEN, exp: 4102444800 } } }
    : { status: 400, json: { ok: false, error: "username_dipakai" } }]]);
  const win = halaman("masuk.html").window; const dok = win.document;
  let tujuan = null;
  await mulaiMasuk(dok, s.klien, { ke: (u) => { tujuan = u; } });
  const kirim = (id, nilai) => { const f = dok.getElementById(id); for (const [k, v] of Object.entries(nilai)) f.elements[k].value = v; f.dispatchEvent(new win.Event("submit", { cancelable: true })); };
  kirim("form-login", { username: "ab", pin: "123456" }); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /Nama pengguna tidak valid/);
  kirim("form-login", { username: "ani", pin: "12" }); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /6 digit/);
  assert.equal(s.panggilan.length, 0, "masukan tidak valid tidak dikirim");
  kirim("form-login", { username: " ani ", pin: "123456" }); await tunggu();
  assert.deepEqual(s.panggilan[0].badan, { action: "login", username: "ani", pin: "123456" });
  assert.equal(tujuan, "index-utama.html");
  assert.equal(s.klien.sesi().profile.username, "ani");
});

test("masuk: galat server ditampilkan dengan pesan ramah dan tombol aktif kembali; daftar memeriksa kedua PIN", async () => {
  const s = siapkanKlien([[/functions\/v1\/vault/, async ({ badan }) => badan.action === "login"
    ? { status: 400, json: { ok: false, error: "pin_salah", sisa: 2 } }
    : { status: 400, json: { ok: false, error: "username_dipakai" } }]]);
  const win = halaman("masuk.html").window; const dok = win.document;
  await mulaiMasuk(dok, s.klien, { ke: () => assert.fail("tidak boleh beralih") });
  const kirim = (id, nilai) => { const f = dok.getElementById(id); for (const [k, v] of Object.entries(nilai)) f.elements[k].value = v; f.dispatchEvent(new win.Event("submit", { cancelable: true })); };
  kirim("form-login", { username: "ani", pin: "123456" }); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /PIN salah\. Sisa percobaan: 2/);
  assert.equal(dok.querySelector("#form-login button[type=submit]").disabled, false);
  kirim("form-daftar", { username: "ani", pin: "123456", pin2: "654321" }); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /tidak sama/);
  assert.equal(s.panggilan.filter((c) => c.badan.action === "daftar").length, 0);
  kirim("form-daftar", { username: "ani", pin: "123456", pin2: "123456" }); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /sudah dipakai/);
});

test("masuk: pengguna yang sudah masuk diberi tahu", async () => {
  const s = siapkanKlien([], { sesiSah: true });
  const dok = halaman("masuk.html").window.document;
  await mulaiMasuk(dok, s.klien, {});
  assert.match(dok.getElementById("pesan").textContent, /sudah masuk sebagai ani/);
});

// ---------- kirim ----------
test("kirim: tanpa sesi dialihkan ke masuk", async () => {
  const s = siapkanKlien([]);
  const dok = halaman("kirim.html").window.document;
  let tujuan = null;
  await mulaiKirim(dok, s.klien, { ke: (u) => { tujuan = u; } });
  assert.equal(tujuan, "masuk.html");
  assert.match(dok.getElementById("pesan").textContent, /masuk dulu/i);
});

test("kirim: mengirim aksi dengan sesi, menampilkan XP, dan memvalidasi masukan", async () => {
  const s = siapkanKlien([[/functions\/v1\/aksi/, async () => ({ status: 200, json: { ok: true, aksi: { id: 7, xp_diberi: 10 } } })]], { sesiSah: true });
  const win = halaman("kirim.html").window; const dok = win.document;
  await mulaiKirim(dok, s.klien, {});
  assert.equal(dok.querySelectorAll("#pilar option").length, 5);
  const form = dok.getElementById("form-kirim");
  const kirim = (n) => { for (const [k, v] of Object.entries(n)) form.elements[k].value = v; form.dispatchEvent(new win.Event("submit", { cancelable: true })); };
  kirim({ judul: "   ", deskripsi: "", media: "" }); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /Judul wajib/);
  kirim({ judul: "Tanam", deskripsi: "", media: "http://x.id/a.png" }); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /https/);
  assert.equal(s.panggilan.length, 0);
  kirim({ pilar: "3", judul: " Tanam jagung ", deskripsi: "langkah", media: "https://x.id/a.png" }); await tunggu();
  assert.deepEqual(s.panggilan[0].badan, { action: "kirim", pilar_aksi: 3, judul_aksi: "Tanam jagung", deskripsi_proses: "langkah", media_url: "https://x.id/a.png", profile_id: P1, token: TOKEN });
  assert.match(dok.getElementById("pesan").textContent, /Aksi terkirim\. Kamu mendapat 10 XP/);
  assert.equal(form.elements.judul.value, "", "formulir dikosongkan");
});

test("kirim: galat server ditampilkan dan tombol aktif kembali", async () => {
  const s = siapkanKlien([[/functions\/v1\/aksi/, async () => ({ status: 400, json: { ok: false, error: "judul_tidak_valid" } })]], { sesiSah: true });
  const win = halaman("kirim.html").window; const dok = win.document;
  await mulaiKirim(dok, s.klien, {});
  const form = dok.getElementById("form-kirim");
  form.elements.judul.value = "x"; form.dispatchEvent(new win.Event("submit", { cancelable: true })); await tunggu();
  assert.match(dok.getElementById("pesan").textContent, /Judul wajib/);
  assert.equal(form.querySelector("button[type=submit]").disabled, false);
});

test("beranda utama: akun menyatu di kartu dan posting langsung lewat pilihan pilar", async () => {
  const dok = halaman("index-utama.html").window.document;
  assert.ok(dok.querySelector("#walletCard #menu"));
  assert.ok(dok.getElementById("tombol-posting"));
  assert.equal(dok.querySelector("nav #menu"), null);
});

test("profil: kerangka, tanpa gaya inline, ruang karya tersembunyi sebelum masuk", () => {
  const dok = halaman("profile.html").window.document;
  assert.ok(dok.getElementById("profile"));
  assert.ok(dok.getElementById("profileWorkspace").classList.contains("sembunyi"));
});

test("ilmu: teks dirakit dari jawaban warga tanpa AI", async () => {
  const { rakitIlmu } = await import("../js/ilmu-pola.js");
  const t = rakitIlmu({ judul_eksperimen: "Pupuk cair daun kelor", pilar_bidang: "ladang", micro_inputs: { metode: "pupuk kelor" }, gate_2_hipotesis: { taktik: "Rendam seminggu", baseline: "Saring ulang", target: "Daun hijau" } });
  for (const bagian of ["Pupuk cair daun kelor", "pupuk kelor", "Rendam seminggu", "Saring ulang", "Daun hijau"]) assert.ok(t.includes(bagian));
});

test("beranda utama: foto dan nama menuju profil, teks jahat tetap teks", async () => {
  const dok = halaman("index-utama.html").window.document;
  const { hiasTeks } = await import("../js/isi-postingan.js");
  const w = dok.createElement("div");
  w.textContent = "<img src=x> halo @budi javascript:alert(1) https://youtu.be/abcdefghijk";
  dok.body.append(w);
  hiasTeks(dok, w);
  assert.equal(w.querySelectorAll("img").length, 0);
  assert.equal(w.querySelector(".sebut").getAttribute("href"), "profile.html?u=budi");
  assert.equal(w.querySelectorAll("a").length, 2);
  assert.match(dok.querySelector("iframe.video").src, /youtube-nocookie\.com\/embed\/abcdefghijk/);
});

test("klien: edit komentar tersedia", async () => {
  const sumber = fs.readFileSync(new URL("../js/klien.js", import.meta.url), "utf8");
  assert.match(sumber, /komentar_ubah/);
});
