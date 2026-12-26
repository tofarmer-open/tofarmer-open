// Uji asap bundel Dashboard: bundel dimuat dengan Deno tiruan dan klien Supabase tiruan, lalu diberi permintaan nyata.
// Membuktikan bahwa berkas hasil bangun dapat dimuat, memasang Deno.serve, dan memetakan galat ke status HTTP yang benar.
// Jalankan:  cd tools && npm install && npm run uji-bundel
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundelFungsi } from "./bangun_dashboard.mjs";

const stub = { name: "stub-supabase", setup(b) {
  b.onResolve({ filter: /^npm:@supabase\/supabase-js@2$/ }, () => ({ path: "stub", namespace: "stub" }));
  b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ loader: "js", contents: `
    const rantai = () => { const p = new Proxy(function () {}, { get: (_, k) => (k === "then" ? (res) => res({ data: [], error: null }) : () => p), apply: () => p }); return p; };
    export const createClient = () => rantai();` }));
} };

const lingkungan = new Map();
let penangan = null;
globalThis.Deno = { env: { get: (n) => lingkungan.get(n) }, serve: (f) => { penangan = f; } };
const KUAT = "x".repeat(40);
let n = 0, lulus = 0;
const ok = (nama) => { lulus++; console.log("LULUS  " + nama); };

for (const nama of ["vault", "aksi"]) {
  const kode = await bundelFungsi(nama, [stub]);
  const file = path.join(os.tmpdir(), `bundel-${nama}-${process.pid}-${n++}.mjs`);
  fs.writeFileSync(file, kode);
  lingkungan.clear();
  lingkungan.set("ALLOWED_ORIGINS", "https://a.id");
  await import("file://" + file);
  assert.equal(typeof penangan, "function", nama + ": Deno.serve dipasang");
  const kirim = (isi, opsi = {}) => penangan(new Request("https://f.test/", { method: "POST", body: isi, headers: opsi.origin ? { origin: opsi.origin } : {}, ...opsi.req }));
  const json = async (r) => r.json();

  let r = await penangan(new Request("https://f.test/", { method: "OPTIONS", headers: { origin: "https://a.id" } }));
  assert.equal(r.status, 204); assert.equal(r.headers.get("access-control-allow-origin"), "https://a.id"); ok(nama + ": OPTIONS 204 dengan CORS untuk asal yang diizinkan");
  r = await penangan(new Request("https://f.test/", { method: "OPTIONS", headers: { origin: "https://jahat.id" } }));
  assert.equal(r.headers.get("access-control-allow-origin"), null); ok(nama + ": asal lain tidak mendapat CORS");
  r = await penangan(new Request("https://f.test/", { method: "GET" }));
  assert.equal(r.status, 405); ok(nama + ": GET ditolak 405");

  r = await kirim('{"action":"check","username":"ani"}');
  assert.equal(r.status, 500); assert.equal((await json(r)).error, "konfigurasi_server"); ok(nama + ": tanpa rahasia server menjawab 500 konfigurasi_server");

  lingkungan.set("SESI_KUNCI", KUAT); lingkungan.set("PIN_PEPPER", KUAT); lingkungan.set("SUPABASE_URL", "https://p.supabase.co");
  r = await kirim('{"action":"check","username":"ani"}');
  assert.equal(r.status, 500); ok(nama + ": tanpa kunci server tetap 500");
  lingkungan.set("SUPABASE_SECRET_KEYS", '{"default":"sb_secret_uji"}');

  r = await kirim("{rusak"); assert.equal(r.status, 400); assert.equal((await json(r)).error, "permintaan_tidak_valid"); ok(nama + ": JSON rusak 400");
  r = await kirim("[1]"); assert.equal(r.status, 400); ok(nama + ": bukan objek 400");
  r = await kirim(JSON.stringify({ x: "a".repeat(20000) })); assert.equal(r.status, 413); ok(nama + ": badan terlalu besar 413");
  r = await kirim('{"action":"hapus_semua"}'); assert.equal(r.status, 400); assert.equal((await json(r)).error, "aksi_tidak_dikenal"); ok(nama + ": aksi tak dikenal 400");

  if (nama === "vault") {
    r = await kirim('{"action":"check","username":"ani"}');
    assert.equal(r.status, 200); assert.deepEqual(await json(r), { ok: true, exists: false }); ok("vault: check lewat repo Supabase 200");
    r = await kirim('{"action":"login","username":"ani","pin":"123456"}');
    assert.equal(r.status, 503); assert.equal((await json(r)).error, "keamanan_belum_dikonfigurasi"); ok("vault: tanpa konfigurasi keamanan menjawab 503 (gagal tertutup)");
  } else {
    r = await kirim('{"action":"kirim","profile_id":"00000000-0000-4000-8000-000000000001","token":"v1.1.x","pilar_aksi":3,"judul_aksi":"x"}');
    assert.equal(r.status, 401); assert.equal((await json(r)).error, "sesi_tidak_valid"); ok("aksi: tanpa sesi sah menjawab 401");
  }
  assert.ok(!kode.includes("SUPABASE_SERVICE_ROLE_KEY") || kode.includes("ambilKunciServer"), "pembaca kunci ada");
}
console.log(`\n${lulus} lulus`);
