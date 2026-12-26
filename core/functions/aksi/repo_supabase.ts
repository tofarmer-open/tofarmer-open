// Implementasi AksiRepo memakai RPC ke fungsi SQL (core/sql/0009). Belum diuji terhadap proyek Supabase sungguhan;
// fungsi SQL yang dipanggilnya diuji di core/sql/tests.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { AksiRepo, Reaksi } from "./repo.ts";

function periksa<T>(r: { data: T | null; error: { message: string } | null }, konteks: string): T {
  if (r.error) {
    if (r.error.message.includes("aksi tidak ditemukan")) throw new Error("tidak_ditemukan");
    throw new Error(`${konteks}: ${r.error.message}`);
  }
  return r.data as T;
}

export function aksiSupabase(db: SupabaseClient): AksiRepo {
  return {
    async kirim(profileId, pilar, judul, deskripsi, media, privat) {
      return periksa(await db.rpc("aksi_kirim", { p_profile_id: profileId, p_pilar: pilar, p_judul: judul, p_deskripsi: deskripsi, p_media: media, p_privat: privat }), "kirim");
    },
    async hapus(profileId, id) {
      return periksa(await db.rpc("aksi_hapus", { p_profile_id: profileId, p_id: id }), "hapus") === true;
    },
    async komentar(profileId, contributionId, isi) {
      return periksa(await db.rpc("komentar_tambah", { p_profile_id: profileId, p_contribution_id: contributionId, p_isi: isi }), "komentar");
    },
    async reaksi(profileId, jenis, kontenId, tipe) {
      return periksa(await db.rpc("reaksi_set", { p_profile_id: profileId, p_jenis: jenis, p_konten_id: kontenId, p_tipe: tipe }), "reaksi") as Reaksi;
    },
  };
}
