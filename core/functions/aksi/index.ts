// Titik masuk Edge Function `aksi` (Deno). POST JSON: { "action": "kirim|hapus|komentar|reaksi", "profile_id", "token", ... }.
import { createClient } from "npm:@supabase/supabase-js@2";
import { handleAksi } from "./logic.ts";
import { aksiSupabase } from "./repo_supabase.ts";
import { repoSupabase } from "../vault/repo_supabase.ts";
import { bacaBadan, daftarAsal, jawab, kepala, statusDari } from "../_bersama/http.ts";
import { ambilKunciServer } from "../_bersama/env.ts";

const asal = daftarAsal(Deno.env.get("ALLOWED_ORIGINS"));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: kepala(req, asal) });
  if (req.method !== "POST") return jawab(req, asal, 405, { ok: false, error: "metode_tidak_diizinkan" });
  try {
    const sesiKunci = Deno.env.get("SESI_KUNCI") ?? "";
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const kunciServer = ambilKunciServer((n) => Deno.env.get(n)) ?? "";
    if (sesiKunci.length < 32 || !url || !kunciServer) {
      console.error("konfigurasi server belum lengkap (SESI_KUNCI minimal 32 karakter)");
      return jawab(req, asal, 500, { ok: false, error: "konfigurasi_server" });
    }
    const b = await bacaBadan(req, asal);
    if ("galat" in b) return b.galat;
    const { action, ...badan } = b.badan;
    const db = createClient(url, kunciServer, { auth: { persistSession: false, autoRefreshToken: false } });
    // Foto postingan: bucket "post" (dibuat otomatis) hanya menerima JPEG sampai 1 MB lewat alamat sekali pakai.
    const urlGambar = async (id: string) => {
      const nama = `${id}/${crypto.randomUUID()}.jpg`;
      const minta = () => db.storage.from("post").createSignedUploadUrl(nama);
      let { data, error } = await minta();
      if (error) {
        await db.storage.createBucket("post", { public: true, fileSizeLimit: 1024 * 1024, allowedMimeTypes: ["image/jpeg"] });
        ({ data, error } = await minta());
      }
      if (error || !data) throw new Error("alamat unggah gagal");
      return { url: data.signedUrl, publik: db.storage.from("post").getPublicUrl(nama).data.publicUrl };
    };
    const deps = { repo: repoSupabase(db), aksi: aksiSupabase(db), sesiKunci, now: () => Date.now(), urlGambar };
    const res = await handleAksi(action, badan, deps);
    return jawab(req, asal, statusDari(res), res);
  } catch (e) {
    console.error("aksi:", e instanceof Error ? e.message : "galat tak dikenal");
    return jawab(req, asal, 500, { ok: false, error: "galat_server" });
  }
});
