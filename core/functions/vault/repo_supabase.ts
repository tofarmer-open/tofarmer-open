// Implementasi Repo untuk produksi memakai supabase-js dengan kunci service_role (hanya di server).
// Berkas ini belum diuji terhadap proyek Supabase sungguhan; logika yang memakainya diuji di tests/.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { CatatanPin } from "./lib.ts";
import type { BarisKode, BarisPin, Profil, Repo } from "./repo.ts";

const KOLOM_PROFIL = "id, username, role, bio, avatar_url, dibuat";

type Hasil<T> = { data: T | null; error: { message: string; code?: string } | null };

function ambil<T>(r: Hasil<T>, konteks: string): T | null {
  if (r.error) throw new Error(`${konteks}: ${r.error.message}`);
  return r.data;
}

// Karakter khusus pola ilike diloloskan agar nama dengan "_" tidak cocok ke nama lain.
const loloskan = (u: string) => u.replace(/[\\%_]/g, (c) => "\\" + c);

export function repoSupabase(db: SupabaseClient): Repo {
  return {
    async ambilPengaturan(key) {
      const r = await db.from("app_settings").select("value").eq("key", key).maybeSingle();
      const baris = ambil(r as Hasil<{ value: unknown }>, "ambilPengaturan");
      return baris ? baris.value : null;
    },

    async simpanPengaturan(key, value, oleh) {
      const r = await db.from("app_settings").upsert({ key, value, updated_at: new Date().toISOString(), updated_by: oleh });
      if (r.error) throw new Error("simpanPengaturan: " + r.error.message);
    },

    async cariProfilByUsername(username) {
      const r = await db.from("profiles").select(KOLOM_PROFIL).ilike("username", loloskan(username)).limit(5);
      const baris = (ambil(r as Hasil<Profil[]>, "cariProfil") ?? []) as Profil[];
      return baris.find((p) => p.username.toLowerCase() === username.toLowerCase()) ?? null;
    },

    async ambilProfil(id) {
      const r = await db.from("profiles").select(KOLOM_PROFIL).eq("id", id).maybeSingle();
      return ambil(r as Hasil<Profil>, "ambilProfil");
    },

    async daftarkan(username, rec: CatatanPin) {
      const r = await db.rpc("akun_daftar", { p_username: username, p_algo: rec.algo, p_salt: rec.salt, p_pin_hash: rec.pin_hash });
      if (r.error) {
        if (r.error.code === "23505") throw new Error("username_dipakai");
        throw new Error("daftarkan: " + r.error.message);
      }
      return r.data as Profil;
    },

    async ubahProfil(id, ubah) {
      const r = await db.from("profiles").update(ubah).eq("id", id).select(KOLOM_PROFIL).single();
      return ambil(r as Hasil<Profil>, "ubahProfil") as Profil;
    },

    async simpanKontak(id, kontak) {
      const r = await db.from("profil_kontak").upsert({ profile_id: id, ...kontak, diubah: new Date().toISOString() });
      if (r.error) throw new Error("simpanKontak: " + r.error.message);
    },

    async ambilPin(id) {
      const r = await db.from("pin_secrets").select("profile_id, algo, salt, pin_hash, fails, locked_until").eq("profile_id", id).maybeSingle();
      return ambil(r as Hasil<BarisPin>, "ambilPin");
    },

    async simpanPin(id, rec) {
      const r = await db.from("pin_secrets").upsert({
        profile_id: id, algo: rec.algo, salt: rec.salt, pin_hash: rec.pin_hash,
        fails: 0, locked_until: null, updated_at: new Date().toISOString(),
      });
      if (r.error) throw new Error("simpanPin: " + r.error.message);
    },

    async setGagalPin(id, fails, lockedUntil) {
      const r = await db.from("pin_secrets").update({ fails, locked_until: lockedUntil }).eq("profile_id", id);
      if (r.error) throw new Error("setGagalPin: " + r.error.message);
    },

    async ambilKodeReset(id) {
      const r = await db.from("pin_reset_codes").select("profile_id, kode_hash, kedaluwarsa_pada, fails").eq("profile_id", id).maybeSingle();
      return ambil(r as Hasil<BarisKode>, "ambilKodeReset");
    },

    async simpanKodeReset(row) {
      const r = await db.from("pin_reset_codes").upsert({
        profile_id: row.profile_id, kode_hash: row.kode_hash, kedaluwarsa_pada: row.kedaluwarsa_pada,
        fails: row.fails, dibuat_oleh: row.dibuat_oleh, created_at: new Date().toISOString(),
      });
      if (r.error) throw new Error("simpanKodeReset: " + r.error.message);
    },

    async setGagalKodeReset(id, fails) {
      const r = await db.from("pin_reset_codes").update({ fails }).eq("profile_id", id);
      if (r.error) throw new Error("setGagalKodeReset: " + r.error.message);
    },

    async hapusKodeReset(id) {
      const r = await db.from("pin_reset_codes").delete().eq("profile_id", id);
      if (r.error) throw new Error("hapusKodeReset: " + r.error.message);
    },

    async catatAkses(id, aksi, ok) {
      const r = await db.from("log_akses").insert({ profile_id: id, aksi, ok });
      if (r.error) throw new Error("catatAkses: " + r.error.message);
    },
  };
}
