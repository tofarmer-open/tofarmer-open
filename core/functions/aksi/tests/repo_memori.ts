// AksiRepo tiruan. Aturan kemungkinan ditemukan dan visibilitas ditegakkan di SQL (diuji di core/sql/tests);
// di sini hanya memeriksa sambungan logika: siapa yang dikirim ke repo, dan pemetaan galat.
import type { AksiRepo } from "../repo.ts";

export function buatAksiMemori() {
  const panggilan: { fn: string; args: unknown[] }[] = [];
  const ada = new Set<number>([1, 2]);
  let n = 100;
  const aksi: AksiRepo = {
    async kirim(profileId, pilar, judul, deskripsi, media, privat) {
      panggilan.push({ fn: "kirim", args: [profileId, pilar, judul, deskripsi, media, privat] });
      ada.add(++n);
      return { id: n, profile_id: profileId, pilar_aksi: pilar, judul_aksi: judul, is_private: privat, dibuat: new Date(0).toISOString(), xp_diberi: 0 };
    },
    async hapus(profileId, id) {
      panggilan.push({ fn: "hapus", args: [profileId, id] });
      return ada.delete(id);
    },
    async komentar(profileId, contributionId, isi) {
      panggilan.push({ fn: "komentar", args: [profileId, contributionId, isi] });
      if (!ada.has(contributionId)) throw new Error("tidak_ditemukan");
      return { id: 1, contribution_id: contributionId, profile_id: profileId, isi, dibuat: new Date(0).toISOString() };
    },
    async reaksi(profileId, jenis, kontenId, tipe) {
      panggilan.push({ fn: "reaksi", args: [profileId, jenis, kontenId, tipe] });
      if (!ada.has(Number(kontenId))) throw new Error("tidak_ditemukan");
      return "dibuat";
    },
  };
  return { aksi, panggilan, ada };
}
