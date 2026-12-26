// Uji pembantu HTTP. Jalankan:  node --test core/functions/_bersama/http.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAKS_BADAN, bacaBadan, daftarAsal, jawab, kepala, statusDari } from "./http.ts";

const ASAL = ["https://a.id", "https://b.id"];
const req = (isi: string, asal?: string) => new Request("https://x.test/f", { method: "POST", body: isi, headers: asal ? { origin: asal } : {} });

test("daftarAsal memisahkan dan merapikan", () => {
  assert.deepEqual(daftarAsal(" https://a.id , https://b.id,, "), ASAL);
  assert.deepEqual(daftarAsal(undefined), []);
  assert.deepEqual(daftarAsal(""), []);
});

test("CORS: hanya asal yang diizinkan yang dipantulkan", () => {
  assert.equal(kepala(req("{}", "https://a.id"), ASAL)["Access-Control-Allow-Origin"], "https://a.id");
  assert.equal(kepala(req("{}", "https://jahat.id"), ASAL)["Access-Control-Allow-Origin"], undefined);
  assert.equal(kepala(req("{}"), ASAL)["Access-Control-Allow-Origin"], undefined);
  assert.equal(kepala(req("{}", "https://a.id"), [])["Access-Control-Allow-Origin"], undefined, "tanpa daftar, tidak ada yang diizinkan");
  assert.equal(kepala(req("{}"), ASAL)["Vary"], "Origin");
});

test("jawab: JSON, status, dan tanpa cache", async () => {
  const r = jawab(req("{}", "https://a.id"), ASAL, 401, { ok: false });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get("content-type"), "application/json");
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(await r.json(), { ok: false });
});

test("bacaBadan: objek sah, bukan objek, JSON rusak, terlalu besar", async () => {
  const sah = await bacaBadan(req('{"action":"x","n":1}'), ASAL);
  assert.deepEqual("badan" in sah ? sah.badan : null, { action: "x", n: 1 });
  for (const isi of ["[1,2]", "null", "5", '"teks"', "{rusak", ""]) {
    const r = await bacaBadan(req(isi), ASAL);
    assert.ok("galat" in r, isi);
    assert.equal((r as { galat: Response }).galat.status, 400);
  }
  const besar = await bacaBadan(req(JSON.stringify({ x: "a".repeat(MAKS_BADAN) })), ASAL);
  assert.equal((besar as { galat: Response }).galat.status, 413);
});

test("statusDari memetakan galat", () => {
  assert.equal(statusDari({ ok: true }), 200);
  assert.equal(statusDari({ ok: false, error: "sesi_tidak_valid" }), 401);
  assert.equal(statusDari({ ok: false, error: "izin_ditolak" }), 403);
  assert.equal(statusDari({ ok: false, error: "tidak_ditemukan" }), 404);
  assert.equal(statusDari({ ok: false, error: "terkunci" }), 429);
  assert.equal(statusDari({ ok: false, error: "keamanan_belum_dikonfigurasi" }), 503);
  assert.equal(statusDari({ ok: false, error: "apa_saja" }), 400);
});
