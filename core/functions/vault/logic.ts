// Logika aksi Core: akun, sesi, PIN, profil, kode reset, dan pengaturan.
// Murni terhadap antarmuka Repo; tidak menyentuh jaringan atau lingkungan. Diuji di tests/.
import type { Deps, DepsSesi, Peran, Profil } from "./repo.ts";
import { buatCatatanPin, buatToken, hashKodeReset, kodeAcak8, periksaPin, periksaToken, pinValid, timingSafeEqual } from "./lib.ts";
import { uraiKebijakan } from "./kebijakan.ts";
import type { Kebijakan } from "./kebijakan.ts";

export type Res = { ok: true; [k: string]: unknown } | { ok: false; error: string; [k: string]: unknown };
type Badan = Record<string, unknown>;

const ok = (x: Record<string, unknown> = {}): Res => ({ ok: true, ...x });
const gagal = (error: string, x: Record<string, unknown> = {}): Res => ({ ok: false, error, ...x });

const RE_USERNAME = /^[A-Za-z0-9_.-]{3,32}$/;
const RE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KUNCI_PENGATURAN = new Set(["kebijakan_ilmu", "keamanan", "akun_khusus", "identitas", "token", "ekonomi", "poin_dan_pangkat", "keanggotaan", "tugas", "kontak"]);
const TINGKAT: Record<Peran, number> = { anggota: 1, pengurus: 2, admin: 3 };

function profilAman(p: Profil) {
  return { id: p.id, username: p.username, role: p.role, bio: p.bio, avatar_url: p.avatar_url, dibuat: p.dibuat };
}

async function muatKebijakan(d: Deps): Promise<{ k: Kebijakan } | { gagal: Res }> {
  const r = uraiKebijakan(await d.repo.ambilPengaturan("keamanan"));
  if (!r.ok) return { gagal: gagal("keamanan_belum_dikonfigurasi", { bidang: r.bidang }) };
  return { k: r.kebijakan };
}

async function catat(d: Deps, id: string | null, aksi: string, berhasil: boolean) {
  try {
    await d.repo.catatAkses(id, aksi, berhasil);
  } catch (e) {
    console.error("catatAkses:", e);
  }
}

async function sesiBaru(p: Profil, d: Deps, k: Kebijakan): Promise<{ token: string; exp: number } | null> {
  const pin = await d.repo.ambilPin(p.id);
  if (!pin || !pin.salt) return null;
  return await buatToken(p.id, pin.salt, d.sesiKunci, d.now(), k.sesi_hari);
}

// Membuktikan identitas dari profile_id + token. Identitas tidak pernah dipercaya dari isi permintaan saja.
export async function autentikasi(body: Badan, d: DepsSesi): Promise<{ profil: Profil } | { gagal: Res }> {
  const id = body.profile_id;
  if (typeof id !== "string" || !RE_ID.test(id)) return { gagal: gagal("sesi_tidak_valid") };
  const pin = await d.repo.ambilPin(id);
  if (!pin || !(await periksaToken(body.token, id, pin.salt, d.sesiKunci, d.now()))) return { gagal: gagal("sesi_tidak_valid") };
  const profil = await d.repo.ambilProfil(id);
  return profil ? { profil } : { gagal: gagal("sesi_tidak_valid") };
}

// Verifikasi PIN dengan batas salah dan penguncian sementara (angka dari kebijakan).
async function verifikasiPin(profil: Profil, pin: unknown, d: Deps, k: Kebijakan): Promise<Res> {
  if (!pinValid(pin)) return gagal("format_pin_salah");
  const baris = await d.repo.ambilPin(profil.id);
  if (!baris) return gagal("belum_punya_pin");
  const now = d.now();
  if (baris.locked_until && Date.parse(baris.locked_until) > now) {
    return gagal("terkunci", { coba_lagi_menit: Math.ceil((Date.parse(baris.locked_until) - now) / 60000) });
  }
  if (await periksaPin(pin, baris, d.pepper)) {
    if (baris.fails > 0 || baris.locked_until) await d.repo.setGagalPin(profil.id, 0, null);
    return ok();
  }
  const fails = baris.fails + 1;
  if (fails >= k.maks_salah_pin) {
    await d.repo.setGagalPin(profil.id, 0, new Date(now + k.kunci_menit * 60000).toISOString());
    return gagal("terkunci", { coba_lagi_menit: k.kunci_menit });
  }
  await d.repo.setGagalPin(profil.id, fails, null);
  return gagal("pin_salah", { sisa: k.maks_salah_pin - fails });
}

function usernameDari(body: Badan): string | null {
  const u = body.username;
  return typeof u === "string" && u.length <= 100 ? u.trim() : null;
}

export async function handle(action: unknown, body: Badan, d: Deps): Promise<Res> {
  switch (action) {
    case "check": {
      const u = usernameDari(body);
      if (!u) return ok({ exists: false });
      return ok({ exists: !!(await d.repo.cariProfilByUsername(u)) });
    }

    case "daftar": {
      const m = await muatKebijakan(d);
      if ("gagal" in m) return m.gagal;
      if (!m.k.pendaftaran_terbuka) return gagal("pendaftaran_ditutup");
      const u = usernameDari(body);
      if (!u || !RE_USERNAME.test(u)) return gagal("username_tidak_valid");
      if (!pinValid(body.pin)) return gagal("format_pin_salah");
      if (await d.repo.cariProfilByUsername(u)) return gagal("username_dipakai");
      let profil: Profil;
      try {
        profil = await d.repo.daftarkan(u, await buatCatatanPin(body.pin, d.pepper));
      } catch (e) {
        if (e instanceof Error && e.message === "username_dipakai") return gagal("username_dipakai");
        throw e;
      }
      await catat(d, profil.id, "daftar", true);
      const sesi = await sesiBaru(profil, d, m.k);
      return ok({ profile: profilAman(profil), ...(sesi ? { session: sesi } : {}) });
    }

    case "login": {
      const m = await muatKebijakan(d);
      if ("gagal" in m) return m.gagal;
      const u = usernameDari(body);
      const profil = u ? await d.repo.cariProfilByUsername(u) : null;
      if (!profil) return gagal("kredensial_salah");
      const v = await verifikasiPin(profil, body.pin, d, m.k);
      await catat(d, profil.id, "login", v.ok);
      if (!v.ok) return v;
      const sesi = await sesiBaru(profil, d, m.k);
      return ok({ profile: profilAman(profil), ...(sesi ? { session: sesi } : {}) });
    }

    case "sesi": {
      const a = await autentikasi(body, d);
      if ("gagal" in a) return a.gagal;
      return ok({ profile: profilAman(a.profil) });
    }

    // Foto profil: JPEG kecil (sudah diperkecil di browser) disimpan ke Storage, alamatnya ditulis ke profil.
    case "avatar_unggah": {
      const a = await autentikasi(body, d);
      if ("gagal" in a) return a.gagal;
      const data = body.data;
      // Diawali "/9j/" = tanda berkas JPEG dalam base64.
      if (typeof data !== "string" || data.length > 14000 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data)) return gagal("avatar_tidak_valid");
      const unggah = (d as Deps & { unggahAvatar?: (id: string, isi: Uint8Array) => Promise<string> }).unggahAvatar;
      if (!unggah) return gagal("aksi_tidak_dikenal");
      const url = await unggah(a.profil.id, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
      const profil = await d.repo.ubahProfil(a.profil.id, { avatar_url: url });
      return ok({ profile: profilAman(profil) });
    }

    case "ganti_pin": {
      const m = await muatKebijakan(d);
      if ("gagal" in m) return m.gagal;
      const a = await autentikasi(body, d);
      if ("gagal" in a) return a.gagal;
      if (!pinValid(body.pin_baru)) return gagal("format_pin_salah");
      if (body.pin_baru === body.pin_lama) return gagal("pin_baru_sama");
      const v = await verifikasiPin(a.profil, body.pin_lama, d, m.k);
      await catat(d, a.profil.id, "ganti_pin", v.ok);
      if (!v.ok) return v;
      await d.repo.simpanPin(a.profil.id, await buatCatatanPin(body.pin_baru, d.pepper)); // garam baru: semua sesi lama gugur
      const sesi = await sesiBaru(a.profil, d, m.k);
      return ok(sesi ? { session: sesi } : {});
    }

    case "profil_ubah": {
      const a = await autentikasi(body, d);
      if ("gagal" in a) return a.gagal;
      const ubah: { bio?: string; avatar_url?: string | null } = {};
      if (body.bio !== undefined) {
        if (typeof body.bio !== "string" || body.bio.length > 500) return gagal("bio_tidak_valid");
        ubah.bio = body.bio;
      }
      if (body.avatar_url !== undefined) {
        const v = body.avatar_url;
        if (v !== null && (typeof v !== "string" || v.length > 500 || !/^https:\/\//.test(v))) return gagal("avatar_tidak_valid");
        ubah.avatar_url = v as string | null;
      }
      const kontak: { email?: string | null; no_hp?: string | null } = {};
      if (body.email !== undefined) {
        const v = body.email;
        if (v !== null && (typeof v !== "string" || v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))) return gagal("email_tidak_valid");
        kontak.email = v as string | null;
      }
      if (body.no_hp !== undefined) {
        const v = body.no_hp;
        const bersih = typeof v === "string" ? v.replace(/[\s-]/g, "") : null;
        if (v !== null && (bersih === null || !/^\+?[0-9]{6,20}$/.test(bersih))) return gagal("no_hp_tidak_valid");
        kontak.no_hp = v === null ? null : bersih;
      }
      let profil = a.profil;
      if (Object.keys(ubah).length) profil = await d.repo.ubahProfil(profil.id, ubah);
      if (Object.keys(kontak).length) await d.repo.simpanKontak(profil.id, kontak);
      return ok({ profile: profilAman(profil) });
    }

    case "admin_buat_kode_reset": {
      const m = await muatKebijakan(d);
      if ("gagal" in m) return m.gagal;
      const a = await autentikasi(body, d);
      if ("gagal" in a) return a.gagal;
      if (TINGKAT[a.profil.role] < TINGKAT.pengurus) return gagal("izin_ditolak");
      const u = usernameDari(body);
      const target = u ? await d.repo.cariProfilByUsername(u) : null;
      if (!target) return gagal("tidak_ditemukan");
      // Hak paling kecil: pengurus hanya untuk anggota; pengurus dan admin hanya oleh admin, dan bukan diri sendiri.
      const butuhAdmin = target.role !== "anggota";
      if (butuhAdmin && (a.profil.role !== "admin" || target.id === a.profil.id)) return gagal("izin_ditolak");
      const kode = kodeAcak8();
      const kedaluwarsa = new Date(d.now() + m.k.kode_reset_menit * 60000).toISOString();
      await d.repo.simpanKodeReset({ profile_id: target.id, kode_hash: await hashKodeReset(target.id, kode, d.pepper), kedaluwarsa_pada: kedaluwarsa, fails: 0, dibuat_oleh: a.profil.id });
      await catat(d, a.profil.id, "buat_kode_reset", true);
      return ok({ username: target.username, kode, berlaku_menit: m.k.kode_reset_menit, kedaluwarsa_pada: kedaluwarsa });
    }

    case "pakai_kode_reset": {
      const m = await muatKebijakan(d);
      if ("gagal" in m) return m.gagal;
      if (!pinValid(body.pin_baru)) return gagal("format_pin_salah");
      const umum = gagal("kode_tidak_valid"); // sengaja generik: tidak membocorkan nama pengguna
      const u = usernameDari(body);
      const profil = u ? await d.repo.cariProfilByUsername(u) : null;
      const kode = typeof body.kode === "string" ? body.kode.replace(/\D/g, "") : "";
      if (!profil || kode.length !== 8) return umum;
      const baris = await d.repo.ambilKodeReset(profil.id);
      if (!baris) return umum;
      if (Date.parse(baris.kedaluwarsa_pada) <= d.now()) {
        await d.repo.hapusKodeReset(profil.id);
        return umum;
      }
      if (!timingSafeEqual(await hashKodeReset(profil.id, kode, d.pepper), baris.kode_hash)) {
        const fails = baris.fails + 1;
        if (fails >= m.k.kode_reset_maks_salah) await d.repo.hapusKodeReset(profil.id);
        else await d.repo.setGagalKodeReset(profil.id, fails);
        await catat(d, profil.id, "pakai_kode_reset", false);
        return umum;
      }
      await d.repo.simpanPin(profil.id, await buatCatatanPin(body.pin_baru, d.pepper)); // sesi lama gugur
      await d.repo.hapusKodeReset(profil.id);
      await catat(d, profil.id, "pakai_kode_reset", true);
      return ok();
    }

    case "admin_pengaturan_simpan": {
      const a = await autentikasi(body, d);
      if ("gagal" in a) return a.gagal;
      if (a.profil.role !== "admin") return gagal("izin_ditolak");
      if (typeof body.key !== "string" || !KUNCI_PENGATURAN.has(body.key)) return gagal("kunci_tidak_dikenal");
      const v = body.value;
      if (!v || typeof v !== "object" || Array.isArray(v)) return gagal("nilai_tidak_valid");
      if (body.key === "keamanan") {
        const r = uraiKebijakan(v); // jangan sampai admin mengunci seluruh anggota dengan konfigurasi rusak
        if (!r.ok) return gagal("kebijakan_tidak_valid", { bidang: r.bidang });
      }
      await d.repo.simpanPengaturan(body.key, v, a.profil.id);
      await catat(d, a.profil.id, "pengaturan:" + body.key, true);
      return ok();
    }

    default:
      return gagal("aksi_tidak_dikenal");
  }
}
