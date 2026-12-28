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
    async ubah(profileId, id, teks) {
      const baris = periksa(await db.from("contributions").update({ deskripsi_proses: teks }).eq("id", id).eq("profile_id", profileId).select("id"), "ubah");
      return ((baris as unknown[] | null)?.length ?? 0) > 0;
    },
    async komentarUbah(profileId, id, isi) {
      const baris = periksa(await db.from("comments").update({ isi }).eq("id", id).eq("profile_id", profileId).select("id"), "komentar_ubah");
      return ((baris as unknown[] | null)?.length ?? 0) > 0;
    },
    async drafBaca(profileId) {
      return periksa(await db.from("ilmu_draf").select("progres_data,gate_selesai").eq("profile_id", profileId).maybeSingle(), "draf_baca");
    },
    async drafSimpan(profileId, data, gate) {
      periksa(await db.from("ilmu_draf").upsert({ profile_id: profileId, progres_data: data, gate_selesai: gate, diubah: new Date().toISOString() }), "draf_simpan");
    },
    async drafHapus(profileId) {
      periksa(await db.from("ilmu_draf").delete().eq("profile_id", profileId), "draf_hapus");
    },
    async ilmuAjukan(profileId, judul, proses, pilar) {
      periksa(await db.from("ilmu").insert({ pembuat_id: profileId, judul, proses, pilar_aksi: pilar }), "ilmu_ajukan");
    },
    async ilmuDukung(ilmuId, profileId) {
      return periksa(await db.rpc("ilmu_dukung", { p_ilmu_id: ilmuId, p_profile_id: profileId }), "ilmu_dukung") as string;
    },
    async komentar(profileId, contributionId, isi) {
      return periksa(await db.rpc("komentar_tambah", { p_profile_id: profileId, p_contribution_id: contributionId, p_isi: isi }), "komentar");
    },
    async reaksi(profileId, jenis, kontenId, tipe) {
      return periksa(await db.rpc("reaksi_set", { p_profile_id: profileId, p_jenis: jenis, p_konten_id: kontenId, p_tipe: tipe }), "reaksi") as Reaksi;
    },
  };
}
