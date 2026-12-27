// Titik masuk Edge Function `vault` (Deno). Semua aksi akun lewat satu POST JSON: { "action": "...", ... }.
import { createClient } from "npm:@supabase/supabase-js@2";
import { handle } from "./logic.ts";
import { repoSupabase } from "./repo_supabase.ts";
import { bacaBadan, daftarAsal, jawab, kepala, statusDari } from "../_bersama/http.ts";
import { ambilKunciServer } from "../_bersama/env.ts";

const MIN_RAHASIA = 32;
const asal = daftarAsal(Deno.env.get("ALLOWED_ORIGINS"));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: kepala(req, asal) });
  if (req.method !== "POST") return jawab(req, asal, 405, { ok: false, error: "metode_tidak_diizinkan" });

  try {
    const pepper = Deno.env.get("PIN_PEPPER") ?? "";
    const sesiKunci = Deno.env.get("SESI_KUNCI") ?? "";
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const kunciServer = ambilKunciServer((n) => Deno.env.get(n)) ?? "";
    if (pepper.length < MIN_RAHASIA || sesiKunci.length < MIN_RAHASIA || !url || !kunciServer) {
      console.error("konfigurasi server belum lengkap (PIN_PEPPER, SESI_KUNCI, minimal 32 karakter)");
      return jawab(req, asal, 500, { ok: false, error: "konfigurasi_server" });
    }
    const b = await bacaBadan(req, asal);
    if ("galat" in b) return b.galat;
    const { action, ...badan } = b.badan;

    const db = createClient(url, kunciServer, { auth: { persistSession: false, autoRefreshToken: false } });
    // Bucket "avatar" dibuat otomatis saat unggahan pertama, jadi pemasang tidak perlu langkah tambahan.
    const unggahAvatar = async (id: string, isi: Uint8Array) => {
      const kirim = () => db.storage.from("avatar").upload(`${id}.jpg`, isi, { contentType: "image/jpeg", upsert: true });
      let { error } = await kirim();
      if (error) {
        await db.storage.createBucket("avatar", { public: true });
        ({ error } = await kirim());
      }
      if (error) throw new Error("unggah avatar gagal");
      return `${db.storage.from("avatar").getPublicUrl(`${id}.jpg`).data.publicUrl}?v=${Date.now()}`;
    };
    const deps = { repo: repoSupabase(db), pepper, sesiKunci, now: () => Date.now(), unggahAvatar };
    const res = await handle(action, badan, deps);
    return jawab(req, asal, statusDari(res), res);
  } catch (e) {
    console.error("vault:", e instanceof Error ? e.message : "galat tak dikenal"); // tidak mencetak isi permintaan
    return jawab(req, asal, 500, { ok: false, error: "galat_server" });
  }
});
