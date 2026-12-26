// Jalankan:  node --test core/functions/_bersama/env.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ambilKunciServer } from "./env.ts";

const dari = (o: Record<string, string>) => (n: string) => o[n];

test("kunci secret baru didahulukan", () => {
  assert.equal(ambilKunciServer(dari({ SUPABASE_SECRET_KEYS: '{"default":"sb_secret_abc"}', SUPABASE_SERVICE_ROLE_KEY: "eyJlama" })), "sb_secret_abc");
});
test("tanpa bidang default, kunci teks pertama dipakai", () => {
  assert.equal(ambilKunciServer(dari({ SUPABASE_SECRET_KEYS: '{"kedua":"sb_secret_xyz"}' })), "sb_secret_xyz");
});
test("jatuh ke kunci lama bila kunci baru tidak ada atau rusak", () => {
  assert.equal(ambilKunciServer(dari({ SUPABASE_SERVICE_ROLE_KEY: "eyJlama" })), "eyJlama");
  assert.equal(ambilKunciServer(dari({ SUPABASE_SECRET_KEYS: "{rusak", SUPABASE_SERVICE_ROLE_KEY: "eyJlama" })), "eyJlama");
  assert.equal(ambilKunciServer(dari({ SUPABASE_SECRET_KEYS: '{"default":5}', SUPABASE_SERVICE_ROLE_KEY: "eyJlama" })), "eyJlama");
});
test("tanpa kunci apa pun mengembalikan null", () => {
  assert.equal(ambilKunciServer(dari({})), null);
  assert.equal(ambilKunciServer(dari({ SUPABASE_SECRET_KEYS: "{}" })), null);
});
