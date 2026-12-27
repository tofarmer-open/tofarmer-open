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
    async pesanDaftar(profileId, lewati) {
      const pesan = periksa(await db.from("pesan_warga").select("id,pengirim_id,penerima_id,isi_pesan,sudah_dibaca,dibuat")
        .or(`penerima_id.eq.${profileId},pengirim_id.eq.${profileId}`).order("dibuat", { ascending: false }).range(lewati, lewati + 19), "pesan_daftar");
      // Lencana hanya menampilkan sampai "9+", jadi cukup ambil paling banyak 100 baris.
      const belum = periksa(await db.from("pesan_warga").select("id").eq("penerima_id", profileId).eq("sudah_dibaca", false).limit(100), "pesan_hitung");
      return { pesan: pesan ?? [], belum: (belum as unknown[] | null)?.length ?? 0 };
    },
    async pesanKirim(profileId, username, isi) {
      // Garis bawah dan persen di-escape agar ilike mencocokkan nama persis, tanpa peduli huruf besar.
      const tujuan = periksa(await db.from("profiles").select("id").ilike("username", username.replace(/[\\%_]/g, "\\$&")).maybeSingle(), "pesan_tujuan") as { id: string } | null;
      if (!tujuan) throw new Error("tidak_ditemukan");
      periksa(await db.from("pesan_warga").insert({ pengirim_id: profileId, penerima_id: tujuan.id, isi_pesan: isi }), "pesan_kirim");
    },
    async pesanDibaca(profileId) {
      periksa(await db.from("pesan_warga").update({ sudah_dibaca: true }).eq("penerima_id", profileId).eq("sudah_dibaca", false), "pesan_dibaca");
    },
    async komentar(profileId, contributionId, isi) {
      return periksa(await db.rpc("komentar_tambah", { p_profile_id: profileId, p_contribution_id: contributionId, p_isi: isi }), "komentar");
    },
    async reaksi(profileId, jenis, kontenId, tipe) {
      return periksa(await db.rpc("reaksi_set", { p_profile_id: profileId, p_jenis: jenis, p_konten_id: kontenId, p_tipe: tipe }), "reaksi") as Reaksi;
    },
  };
}
