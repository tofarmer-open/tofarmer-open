// Uji logika vault. Jalankan:  node --test core/functions/vault/tests/vault.test.ts
// (Node 22.18+ menjalankan TypeScript langsung; versi lebih lama: node --experimental-strip-types --test core/functions/vault/tests/vault.test.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { buatCatatanPin, buatToken, kodeAcak8, periksaPin, periksaToken, pinValid } from "../lib.ts";
import { handle } from "../logic.ts";
import { uraiKebijakan } from "../kebijakan.ts";
import { buatRepoMemori } from "./repo_memori.ts";

// Angka uji; bukan kebijakan bawaan. Kebijakan sungguhan dibaca dari app_settings.
const KEBIJAKAN = { maks_salah_pin: 5, kunci_menit: 15, sesi_hari: 30, kode_reset_menit: 60, kode_reset_maks_salah: 5, pendaftaran_terbuka: true };
const PEPPER = "pepper-uji-pepper-uji-pepper-uji-1234";
const KUNCI = "kunci-sesi-uji-kunci-sesi-uji-1234567";

function siapkan(pengaturan: Record<string, unknown> = { keamanan: KEBIJAKAN }) {
  const h = buatRepoMemori({ pengaturan });
  const jam = { t: Date.UTC(2026, 11, 8, 8, 0, 0) };
  const d = { repo: h.repo, pepper: PEPPER, sesiKunci: KUNCI, now: () => jam.t };
  return { h, d, jam, aksi: (a: string, b: Record<string, unknown>) => handle(a, b, d) };
}
type Sesi = { profile: { id: string; username: string }; session: { token: string } };
async function daftar(s: ReturnType<typeof siapkan>, username: string, pin = "123456") {
  const r = (await s.aksi("daftar", { username, pin })) as unknown as Sesi & { ok: boolean };
  assert.equal(r.ok, true);
  return { id: r.profile.id, token: r.session.token, username, pin };
}

// ---------- kripto ----------
test("PIN: catatan benar, salah, dan pepper berbeda", async () => {
  const rec = await buatCatatanPin("123456", PEPPER);
  assert.equal(await periksaPin("123456", rec, PEPPER), true);
  assert.equal(await periksaPin("654321", rec, PEPPER), false);
  assert.equal(await periksaPin("123456", rec, PEPPER + "x"), false);
  const lain = await buatCatatanPin("123456", PEPPER);
  assert.notEqual(rec.salt, lain.salt);
  assert.notEqual(rec.pin_hash, lain.pin_hash);
  assert.equal(await periksaPin("123456", { algo: "sha256", salt: null, pin_hash: "x" }, PEPPER), false, "algoritma lain ditolak");
});

test("PIN: hanya 6 digit", () => {
  assert.equal(pinValid("123456"), true);
  for (const x of ["12345", "1234567", "12345a", "", 123456, null, undefined]) assert.equal(pinValid(x), false);
});

test("token: sah, salah profil, kedaluwarsa, dirusak, garam berubah", async () => {
  const t0 = Date.UTC(2026, 11, 8);
  const { token } = await buatToken("p1", "garam", KUNCI, t0, 30);
  assert.equal(await periksaToken(token, "p1", "garam", KUNCI, t0 + 1000), true);
  assert.equal(await periksaToken(token, "p2", "garam", KUNCI, t0 + 1000), false, "profil lain");
  assert.equal(await periksaToken(token, "p1", "garam-baru", KUNCI, t0 + 1000), false, "PIN diganti");
  assert.equal(await periksaToken(token, "p1", "garam", KUNCI + "x", t0 + 1000), false, "kunci lain");
  assert.equal(await periksaToken(token, "p1", "garam", KUNCI, t0 + 31 * 86400 * 1000), false, "kedaluwarsa");
  const [v, exp, sig] = token.split(".");
  assert.equal(await periksaToken(`${v}.${Number(exp) + 86400}.${sig}`, "p1", "garam", KUNCI, t0), false, "exp diubah");
  assert.equal(await periksaToken(`${v}.${exp}.${"0".repeat(64)}`, "p1", "garam", KUNCI, t0), false, "tanda tangan palsu");
  for (const x of [undefined, null, 5, "", "v1.1.2", "v2." + exp + "." + sig, "x".repeat(300)]) assert.equal(await periksaToken(x, "p1", "garam", KUNCI, t0), false);
  assert.equal(await periksaToken(token, "p1", null, KUNCI, t0), false, "tanpa garam");
});

test("kode acak 8 digit dan tidak konstan", () => {
  const set = new Set(Array.from({ length: 50 }, kodeAcak8));
  assert.ok(set.size > 45);
  for (const k of set) assert.match(k, /^\d{8}$/);
});

test("kebijakan: validasi ketat", () => {
  assert.equal(uraiKebijakan(KEBIJAKAN).ok, true);
  for (const [bidang, nilai] of [["maks_salah_pin", 0], ["kunci_menit", -1], ["sesi_hari", 1.5], ["kode_reset_menit", "60"], ["kode_reset_maks_salah", null], ["pendaftaran_terbuka", "ya"]] as const) {
    const r = uraiKebijakan({ ...KEBIJAKAN, [bidang]: nilai });
    assert.deepEqual(r.ok ? null : r.bidang, bidang);
  }
  assert.equal(uraiKebijakan(null).ok, false);
  assert.equal(uraiKebijakan([]).ok, false);
});

// ---------- gagal tertutup ----------
test("tanpa konfigurasi keamanan, daftar dan login ditolak", async () => {
  const s = siapkan({});
  for (const a of ["daftar", "login", "ganti_pin", "pakai_kode_reset", "admin_buat_kode_reset"]) {
    const r = await s.aksi(a, { username: "ani", pin: "123456", pin_baru: "654321", kode: "12345678" });
    assert.equal(r.ok, false);
    assert.equal((r as { error: string }).error, "keamanan_belum_dikonfigurasi", a);
  }
});

// ---------- daftar ----------
test("daftar: berhasil, memberi sesi, tidak membocorkan hash", async () => {
  const s = siapkan();
  const r = await s.aksi("daftar", { username: "ani_tani", pin: "123456" });
  assert.equal(r.ok, true);
  const teks = JSON.stringify(r);
  assert.ok(!/pin_hash|salt|pbkdf2/.test(teks), "respons tidak memuat data PIN");
  assert.ok((r as unknown as Sesi).session.token.startsWith("v1."));
  assert.equal((r as unknown as { profile: { role: string } }).profile.role, "anggota");
});

test("daftar: menolak nama tidak valid, PIN tidak valid, nama ganda, dan saat ditutup", async () => {
  const s = siapkan();
  assert.equal(((await s.aksi("daftar", { username: "a b", pin: "123456" })) as { error: string }).error, "username_tidak_valid");
  assert.equal(((await s.aksi("daftar", { username: "ab", pin: "123456" })) as { error: string }).error, "username_tidak_valid");
  assert.equal(((await s.aksi("daftar", { username: "ani", pin: "12" })) as { error: string }).error, "format_pin_salah");
  await daftar(s, "Ani");
  assert.equal(((await s.aksi("daftar", { username: "ANI", pin: "123456" })) as { error: string }).error, "username_dipakai");
  const tutup = siapkan({ keamanan: { ...KEBIJAKAN, pendaftaran_terbuka: false } });
  assert.equal(((await tutup.aksi("daftar", { username: "budi", pin: "123456" })) as { error: string }).error, "pendaftaran_ditutup");
});

// ---------- login dan penguncian ----------
test("login: benar, PIN salah menghitung sisa, pengguna tak dikenal", async () => {
  const s = siapkan();
  await daftar(s, "ani");
  const ok = await s.aksi("login", { username: "ani", pin: "123456" });
  assert.equal(ok.ok, true);
  const salah = (await s.aksi("login", { username: "ani", pin: "000000" })) as unknown as { error: string; sisa: number };
  assert.equal(salah.error, "pin_salah");
  assert.equal(salah.sisa, 4);
  assert.equal(((await s.aksi("login", { username: "tidak_ada", pin: "123456" })) as { error: string }).error, "kredensial_salah");
  assert.equal(((await s.aksi("login", { username: "ani", pin: "abc" })) as { error: string }).error, "format_pin_salah");
});

test("login: terkunci pada percobaan ke-5, PIN benar pun ditolak selama terkunci, buka setelah waktunya", async () => {
  const s = siapkan();
  await daftar(s, "ani");
  for (let i = 0; i < 4; i++) assert.equal(((await s.aksi("login", { username: "ani", pin: "000000" })) as { error: string }).error, "pin_salah");
  const kunci = (await s.aksi("login", { username: "ani", pin: "000000" })) as unknown as { error: string; coba_lagi_menit: number };
  assert.equal(kunci.error, "terkunci");
  assert.equal(kunci.coba_lagi_menit, 15);
  assert.equal(((await s.aksi("login", { username: "ani", pin: "123456" })) as { error: string }).error, "terkunci", "PIN benar tetap ditolak");
  s.jam.t += 16 * 60000;
  assert.equal((await s.aksi("login", { username: "ani", pin: "123456" })).ok, true, "terbuka setelah masa kunci");
});

test("login: berhasil mengosongkan hitungan salah", async () => {
  const s = siapkan();
  await daftar(s, "ani");
  for (let i = 0; i < 3; i++) await s.aksi("login", { username: "ani", pin: "000000" });
  await s.aksi("login", { username: "ani", pin: "123456" });
  assert.equal(((await s.aksi("login", { username: "ani", pin: "000000" })) as unknown as { sisa: number }).sisa, 4);
});

test("login dan pendaftaran tercatat di log akses tanpa PIN", async () => {
  const s = siapkan();
  await daftar(s, "ani");
  await s.aksi("login", { username: "ani", pin: "987654" });
  assert.deepEqual(s.h.akses.map((x) => [x.aksi, x.ok]), [["daftar", true], ["login", false]]);
  const teks = JSON.stringify(s.h.akses);
  assert.ok(!teks.includes("987654") && !teks.includes("123456"), "log tidak memuat PIN");
});

// ---------- sesi ----------
test("sesi: sah, profil tertukar, token rusak, dan identitas dari isi permintaan tidak dipercaya", async () => {
  const s = siapkan();
  const a = await daftar(s, "ani");
  const b = await daftar(s, "budi");
  assert.equal((await s.aksi("sesi", { profile_id: a.id, token: a.token })).ok, true);
  assert.equal(((await s.aksi("sesi", { profile_id: b.id, token: a.token })) as { error: string }).error, "sesi_tidak_valid", "token Ani tidak sah untuk Budi");
  assert.equal(((await s.aksi("sesi", { profile_id: a.id, token: a.token + "0" })) as { error: string }).error, "sesi_tidak_valid");
  assert.equal(((await s.aksi("sesi", { profile_id: "bukan-uuid", token: a.token })) as { error: string }).error, "sesi_tidak_valid");
  assert.equal(((await s.aksi("sesi", { username: "ani" })) as { error: string }).error, "sesi_tidak_valid", "username saja tidak cukup");
  s.jam.t += 31 * 86400000;
  assert.equal(((await s.aksi("sesi", { profile_id: a.id, token: a.token })) as { error: string }).error, "sesi_tidak_valid", "kedaluwarsa");
});

// ---------- ganti PIN ----------
test("ganti_pin: butuh PIN lama, sesi lama gugur, sesi baru berlaku", async () => {
  const s = siapkan();
  const a = await daftar(s, "ani");
  assert.equal(((await s.aksi("ganti_pin", { profile_id: a.id, token: a.token, pin_lama: "999999", pin_baru: "654321" })) as { error: string }).error, "pin_salah");
  assert.equal(((await s.aksi("ganti_pin", { profile_id: a.id, token: a.token, pin_lama: "123456", pin_baru: "123456" })) as { error: string }).error, "pin_baru_sama");
  assert.equal(((await s.aksi("ganti_pin", { profile_id: a.id, token: a.token, pin_lama: "123456", pin_baru: "12" })) as { error: string }).error, "format_pin_salah");
  const r = (await s.aksi("ganti_pin", { profile_id: a.id, token: a.token, pin_lama: "123456", pin_baru: "654321" })) as unknown as { ok: boolean; session: { token: string } };
  assert.equal(r.ok, true);
  assert.equal(((await s.aksi("sesi", { profile_id: a.id, token: a.token })) as { error: string }).error, "sesi_tidak_valid", "token lama gugur");
  assert.equal((await s.aksi("sesi", { profile_id: a.id, token: r.session.token })).ok, true);
  assert.equal((await s.aksi("login", { username: "ani", pin: "654321" })).ok, true);
  assert.equal((await s.aksi("login", { username: "ani", pin: "123456" })).ok, false);
});

test("ganti_pin: tanpa sesi sah ditolak dan percobaan PIN lama ikut dikunci", async () => {
  const s = siapkan();
  const a = await daftar(s, "ani");
  assert.equal(((await s.aksi("ganti_pin", { profile_id: a.id, token: "v1.1.x", pin_lama: "123456", pin_baru: "654321" })) as { error: string }).error, "sesi_tidak_valid");
  for (let i = 0; i < 4; i++) await s.aksi("ganti_pin", { profile_id: a.id, token: a.token, pin_lama: "000000", pin_baru: "654321" });
  const r = (await s.aksi("ganti_pin", { profile_id: a.id, token: a.token, pin_lama: "000000", pin_baru: "654321" })) as { error: string };
  assert.equal(r.error, "terkunci");
});

// ---------- profil ----------
test("profil_ubah: menyimpan, memvalidasi, dan menolak tanpa sesi", async () => {
  const s = siapkan();
  const a = await daftar(s, "ani");
  const r = (await s.aksi("profil_ubah", { profile_id: a.id, token: a.token, bio: "petani", avatar_url: "https://contoh.id/a.png", email: "ani@contoh.id", no_hp: "0812-3456-7890" })) as unknown as { ok: boolean; profile: { bio: string } };
  assert.equal(r.ok, true);
  assert.equal(r.profile.bio, "petani");
  assert.deepEqual(s.h.kontak.get(a.id), { email: "ani@contoh.id", no_hp: "081234567890" });
  const salah = async (b: Record<string, unknown>) => ((await s.aksi("profil_ubah", { profile_id: a.id, token: a.token, ...b })) as { error: string }).error;
  assert.equal(await salah({ bio: "x".repeat(501) }), "bio_tidak_valid");
  assert.equal(await salah({ avatar_url: "http://tidak-aman.id/a.png" }), "avatar_tidak_valid");
  assert.equal(await salah({ avatar_url: "javascript:alert(1)" }), "avatar_tidak_valid");
  assert.equal(await salah({ email: "bukan-email" }), "email_tidak_valid");
  assert.equal(await salah({ no_hp: "abc" }), "no_hp_tidak_valid");
  assert.equal(((await s.aksi("profil_ubah", { profile_id: a.id, token: "v1.1.x", bio: "x" })) as { error: string }).error, "sesi_tidak_valid");
});

test("profil_ubah: tidak dapat mengubah peran lewat isi permintaan", async () => {
  const s = siapkan();
  const a = await daftar(s, "ani");
  await s.aksi("profil_ubah", { profile_id: a.id, token: a.token, role: "admin", bio: "x" });
  assert.equal(s.h.profil.get(a.id)!.role, "anggota");
});

// ---------- kode reset ----------
test("kode reset: aturan peran (hak paling kecil)", async () => {
  const s = siapkan();
  const ani = await daftar(s, "ani");
  const peng = await daftar(s, "pengurus1");
  const adm = await daftar(s, "admin1");
  s.h.profil.get(peng.id)!.role = "pengurus";
  s.h.profil.get(adm.id)!.role = "admin";
  const buat = async (dari: { id: string; token: string }, target: string) => (await s.aksi("admin_buat_kode_reset", { profile_id: dari.id, token: dari.token, username: target })) as { ok: boolean; error?: string; kode?: string };
  assert.equal((await buat(ani, "pengurus1")).error, "izin_ditolak", "anggota tidak boleh");
  assert.equal((await buat(peng, "ani")).ok, true, "pengurus boleh untuk anggota");
  assert.equal((await buat(peng, "admin1")).error, "izin_ditolak", "pengurus tidak boleh untuk admin");
  assert.equal((await buat(peng, "pengurus1")).error, "izin_ditolak", "pengurus tidak boleh untuk pengurus");
  assert.equal((await buat(adm, "pengurus1")).ok, true, "admin boleh untuk pengurus");
  assert.equal((await buat(adm, "admin1")).error, "izin_ditolak", "bukan untuk diri sendiri");
  assert.equal((await buat(adm, "tidak_ada")).error, "tidak_ditemukan");
});

test("kode reset: alur lengkap, sekali pakai, sesi dan PIN lama gugur", async () => {
  const s = siapkan();
  const ani = await daftar(s, "ani");
  const peng = await daftar(s, "pengurus1");
  s.h.profil.get(peng.id)!.role = "pengurus";
  const b = (await s.aksi("admin_buat_kode_reset", { profile_id: peng.id, token: peng.token, username: "ani" })) as unknown as { kode: string; berlaku_menit: number };
  assert.match(b.kode, /^\d{8}$/);
  assert.equal(b.berlaku_menit, 60);
  assert.ok(!JSON.stringify([...s.h.kode.values()]).includes(b.kode), "kode tidak disimpan polos");
  assert.equal((await s.aksi("login", { username: "ani", pin: "123456" })).ok, true, "PIN lama berlaku sampai kode dipakai");
  assert.equal((await s.aksi("pakai_kode_reset", { username: "ani", kode: b.kode.slice(0, 4) + "-" + b.kode.slice(4), pin_baru: "246810" })).ok, true, "tanda hubung diabaikan");
  assert.equal(((await s.aksi("sesi", { profile_id: ani.id, token: ani.token })) as { error: string }).error, "sesi_tidak_valid");
  assert.equal((await s.aksi("login", { username: "ani", pin: "246810" })).ok, true);
  assert.equal((await s.aksi("login", { username: "ani", pin: "123456" })).ok, false);
  assert.equal(((await s.aksi("pakai_kode_reset", { username: "ani", kode: b.kode, pin_baru: "111111" })) as { error: string }).error, "kode_tidak_valid", "tidak dapat dipakai dua kali");
});

test("kode reset: salah dihitung, hangus pada batas, dan kedaluwarsa; pesan selalu generik", async () => {
  const s = siapkan();
  await daftar(s, "ani");
  const peng = await daftar(s, "pengurus1");
  s.h.profil.get(peng.id)!.role = "pengurus";
  const buat = async () => ((await s.aksi("admin_buat_kode_reset", { profile_id: peng.id, token: peng.token, username: "ani" })) as unknown as { kode: string }).kode;
  const coba = async (kode: string, nama = "ani") => ((await s.aksi("pakai_kode_reset", { username: nama, kode, pin_baru: "246810" })) as { ok: boolean; error?: string });
  let kode = await buat();
  const salah = kode === "00000000" ? "11111111" : "00000000";
  for (let i = 0; i < 4; i++) assert.equal((await coba(salah)).error, "kode_tidak_valid");
  assert.equal(s.h.kode.size, 1, "belum hangus");
  assert.equal((await coba(salah)).error, "kode_tidak_valid");
  assert.equal(s.h.kode.size, 0, "hangus pada percobaan ke-5");
  assert.equal((await coba(kode)).error, "kode_tidak_valid", "kode benar pun tak berlaku setelah hangus");
  kode = await buat();
  s.jam.t += 61 * 60000;
  assert.equal((await coba(kode)).error, "kode_tidak_valid", "kedaluwarsa");
  assert.equal((await coba("12345678", "tidak_ada")).error, "kode_tidak_valid", "pengguna tak dikenal: pesan sama");
  assert.equal(((await s.aksi("pakai_kode_reset", { username: "ani", kode: "12345678", pin_baru: "12" })) as { error: string }).error, "format_pin_salah");
});

// ---------- pengaturan ----------
test("pengaturan: hanya admin, kunci diizinkan, nilai objek, dan konfigurasi rusak ditolak", async () => {
  const s = siapkan();
  const ani = await daftar(s, "ani");
  const adm = await daftar(s, "admin1");
  s.h.profil.get(adm.id)!.role = "admin";
  const simpan = async (u: { id: string; token: string }, key: string, value: unknown) => (await s.aksi("admin_pengaturan_simpan", { profile_id: u.id, token: u.token, key, value })) as { ok: boolean; error?: string; bidang?: string };
  assert.equal((await simpan(ani, "kebijakan_ilmu", { ambang_suara_ilmu_baku: 3 })).error, "izin_ditolak");
  assert.equal((await simpan(adm, "kebijakan_ilmu", { ambang_suara_ilmu_baku: 3 })).ok, true);
  assert.deepEqual(s.h.pengaturan.get("kebijakan_ilmu"), { ambang_suara_ilmu_baku: 3 });
  assert.equal((await simpan(adm, "kunci_sembarang", { x: 1 })).error, "kunci_tidak_dikenal");
  assert.equal((await simpan(adm, "identitas", [1] as unknown)).error, "nilai_tidak_valid");
  const rusak = await simpan(adm, "keamanan", { ...KEBIJAKAN, maks_salah_pin: 0 });
  assert.equal(rusak.error, "kebijakan_tidak_valid");
  assert.equal(rusak.bidang, "maks_salah_pin");
  assert.deepEqual(s.h.pengaturan.get("keamanan"), KEBIJAKAN, "konfigurasi lama utuh");
  assert.equal((await simpan(adm, "keamanan", { ...KEBIJAKAN, maks_salah_pin: 3 })).ok, true);
});

test("aksi tidak dikenal ditolak", async () => {
  const s = siapkan();
  assert.equal(((await s.aksi("hapus_semua", {})) as { error: string }).error, "aksi_tidak_dikenal");
  assert.equal(((await handle(undefined, {}, s.d)) as { error: string }).error, "aksi_tidak_dikenal");
});

test("avatar_unggah menolak permintaan tanpa sesi", async () => {
  const r = await handle("avatar_unggah", { data: "/9j/AAAA" }, { repo: {} } as never);
  assert.equal(r.ok, false);
});
