// Uji logika `aksi`. Jalankan:  node --test core/functions/aksi/tests/aksi.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { handle as vault } from "../../vault/logic.ts";
import { buatRepoMemori } from "../../vault/tests/repo_memori.ts";
import { handleAksi } from "../logic.ts";
import { buatAksiMemori } from "./repo_memori.ts";

const KEBIJAKAN = { maks_salah_pin: 5, kunci_menit: 15, sesi_hari: 30, kode_reset_menit: 60, kode_reset_maks_salah: 5, pendaftaran_terbuka: true };

async function siapkan() {
  const v = buatRepoMemori({ pengaturan: { keamanan: KEBIJAKAN } });
  const am = buatAksiMemori();
  const d = { repo: v.repo, aksi: am.aksi, sesiKunci: "kunci-sesi-uji-kunci-sesi-uji-1234567", now: () => Date.UTC(2026, 11, 8) };
  const dv = { repo: v.repo, pepper: "pepper-uji-pepper-uji-pepper-uji-1234", sesiKunci: d.sesiKunci, now: d.now };
  const masuk = async (username: string) => {
    const r = (await vault("daftar", { username, pin: "123456" }, dv)) as unknown as { profile: { id: string }; session: { token: string } };
    return { profile_id: r.profile.id, token: r.session.token };
  };
  const aksi = (a: string, b: Record<string, unknown>) => handleAksi(a, b, d);
  return { aksi, masuk, panggilan: am.panggilan };
}
const err = (r: unknown) => (r as { error: string }).error;

test("semua aksi menolak tanpa sesi, dengan token orang lain, dan hanya dengan id", async () => {
  const s = await siapkan();
  const ani = await s.masuk("ani");
  const budi = await s.masuk("budi");
  const badanSah = { pilar_aksi: 3, judul_aksi: "x", contribution_id: 1, id: 1, jenis: "aksi", konten_id: 1, tipe: "sruput", isi: "x" };
  for (const a of ["kirim", "hapus", "komentar", "reaksi"]) {
    assert.equal(err(await s.aksi(a, { ...badanSah })), "sesi_tidak_valid", a + " tanpa sesi");
    assert.equal(err(await s.aksi(a, { ...badanSah, profile_id: budi.profile_id, token: ani.token })), "sesi_tidak_valid", a + " token tertukar");
    assert.equal(err(await s.aksi(a, { ...badanSah, profile_id: ani.profile_id })), "sesi_tidak_valid", a + " hanya id");
  }
  assert.equal(s.panggilan.length, 0, "tidak ada yang sampai ke repositori");
});

test("aksi tidak dikenal ditolak sebelum menyentuh sesi atau database", async () => {
  const s = await siapkan();
  assert.equal(err(await s.aksi("hapus_semua", {})), "aksi_tidak_dikenal");
  assert.equal(err(await handleAksi(undefined, {}, { repo: null as never, aksi: null as never, sesiKunci: "x", now: () => 0 })), "aksi_tidak_dikenal");
});

test("kirim: sukses memakai identitas dari sesi, bukan dari isi permintaan", async () => {
  const s = await siapkan();
  const ani = await s.masuk("ani");
  const budi = await s.masuk("budi");
  const r = (await s.aksi("kirim", { ...ani, pilar_aksi: 3, judul_aksi: "  Tanam jagung  ", deskripsi_proses: "langkah", media_url: "https://contoh.id/a.jpg", is_private: false, profil_id: budi.profile_id, pembuat_id: budi.profile_id })) as unknown as { ok: boolean; aksi: { profile_id: string } };
  assert.equal(r.ok, true);
  assert.equal(r.aksi.profile_id, ani.profile_id);
  assert.deepEqual(s.panggilan[0].args, [ani.profile_id, 3, "Tanam jagung", "langkah", "https://contoh.id/a.jpg", false]);
});

test("kirim: validasi masukan", async () => {
  const s = await siapkan();
  const ani = await s.masuk("ani");
  const salah = async (b: Record<string, unknown>) => err(await s.aksi("kirim", { ...ani, pilar_aksi: 3, judul_aksi: "ok", ...b }));
  assert.equal(await salah({ pilar_aksi: 0 }), "pilar_tidak_valid");
  assert.equal(await salah({ pilar_aksi: 6 }), "pilar_tidak_valid");
  assert.equal(await salah({ pilar_aksi: "3" }), "pilar_tidak_valid");
  assert.equal(await salah({ pilar_aksi: 2.5 }), "pilar_tidak_valid");
  assert.equal(await salah({ judul_aksi: "   " }), "judul_tidak_valid");
  assert.equal(await salah({ judul_aksi: "x".repeat(141) }), "judul_tidak_valid");
  assert.equal(await salah({ judul_aksi: 5 }), "judul_tidak_valid");
  assert.equal(await salah({ deskripsi_proses: "x".repeat(5001) }), "deskripsi_tidak_valid");
  assert.equal(await salah({ media_url: "http://contoh.id/a.jpg" }), "media_tidak_valid");
  assert.equal(await salah({ media_url: "javascript:alert(1)" }), "media_tidak_valid");
  assert.equal(await salah({ media_url: "data:text/html,<script>1</script>" }), "media_tidak_valid");
  assert.equal(await salah({ media_url: "https://user:sandi@contoh.id/a.jpg" }), "media_tidak_valid");
  assert.equal(await salah({ media_url: "bukan url" }), "media_tidak_valid");
  assert.equal(await salah({ media_url: "https://contoh.id/" + "a".repeat(500) }), "media_tidak_valid");
  assert.equal(await salah({ is_private: "ya" }), "privat_tidak_valid");
  assert.equal(s.panggilan.length, 0, "masukan tidak valid tidak sampai ke repositori");
  assert.equal((await s.aksi("kirim", { ...ani, pilar_aksi: 5, judul_aksi: "minimal" })).ok, true, "hanya pilar dan judul wajib");
});

test("hapus: memetakan hasil repositori dan memvalidasi id", async () => {
  const s = await siapkan();
  const ani = await s.masuk("ani");
  assert.equal((await s.aksi("hapus", { ...ani, id: 1 })).ok, true);
  assert.equal(err(await s.aksi("hapus", { ...ani, id: 1 })), "tidak_ditemukan");
  for (const id of [0, -1, 1.5, "1", null, undefined]) assert.equal(err(await s.aksi("hapus", { ...ani, id })), "id_tidak_valid");
});

test("komentar: validasi, pemetaan tidak_ditemukan, dan pemangkasan spasi", async () => {
  const s = await siapkan();
  const ani = await s.masuk("ani");
  const r = (await s.aksi("komentar", { ...ani, contribution_id: 2, isi: "  bagus  " })) as unknown as { komentar: { isi: string } };
  assert.equal(r.komentar.isi, "bagus");
  assert.equal(err(await s.aksi("komentar", { ...ani, contribution_id: 999, isi: "x" })), "tidak_ditemukan");
  assert.equal(err(await s.aksi("komentar", { ...ani, contribution_id: 2, isi: "   " })), "komentar_tidak_valid");
  assert.equal(err(await s.aksi("komentar", { ...ani, contribution_id: 2, isi: "x".repeat(1001) })), "komentar_tidak_valid");
  assert.equal(err(await s.aksi("komentar", { ...ani, contribution_id: "2", isi: "x" })), "id_tidak_valid");
});

test("reaksi: hanya jenis aksi, tipe sah, id angka; id boleh angka atau teks angka", async () => {
  const s = await siapkan();
  const ani = await s.masuk("ani");
  assert.equal(((await s.aksi("reaksi", { ...ani, jenis: "aksi", konten_id: 1, tipe: "sruput" })) as unknown as { hasil: string }).hasil, "dibuat");
  assert.equal((await s.aksi("reaksi", { ...ani, jenis: "aksi", konten_id: "2", tipe: "cangkul" })).ok, true);
  assert.equal(err(await s.aksi("reaksi", { ...ani, jenis: "aksi", konten_id: 999, tipe: "sruput" })), "tidak_ditemukan");
  assert.equal(err(await s.aksi("reaksi", { ...ani, jenis: "artikel", konten_id: 1, tipe: "sruput" })), "jenis_tidak_valid");
  assert.equal(err(await s.aksi("reaksi", { ...ani, jenis: "aksi", konten_id: 1, tipe: "hati" })), "tipe_tidak_valid");
  for (const id of ["abc", "-1", "1e3", "0", "1.5", "", "99999999999999999999", null, undefined]) {
    assert.equal(err(await s.aksi("reaksi", { ...ani, jenis: "aksi", konten_id: id, tipe: "sruput" })), "id_tidak_valid", String(id));
  }
});

test("galat tak terduga dari repositori diteruskan (menjadi 500), bukan disamarkan", async () => {
  const s = await siapkan();
  const ani = await s.masuk("ani");
  const rusak = { repo: null as never, aksi: { kirim: async () => { throw new Error("database mati"); } } as never, sesiKunci: "x", now: () => 0 };
  await assert.rejects(() => handleAksi("kirim", { ...ani, pilar_aksi: 3, judul_aksi: "x" }, rusak));
});

test("pesan: ditolak tanpa sesi", async () => {
  const r = await handleAksi("pesan_daftar", {}, { repo: {}, aksi: {}, sesiKunci: "x".repeat(32), now: () => Date.now() } as never);
  assert.equal(r.ok, false);
});
