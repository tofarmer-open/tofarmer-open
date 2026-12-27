// DIHASILKAN OTOMATIS dari core/functions/vault/ oleh tools/bangun_dashboard.mjs. Jangan disunting di sini.
// Tempel seluruh isi berkas ini ke editor Edge Function di Dashboard Supabase (satu berkas).


// ../core/functions/vault/index.ts
import { createClient } from "npm:@supabase/supabase-js@2";

// ../core/functions/vault/lib.ts
var PBKDF2_ITER = 12e4;
var PANJANG_PIN = 6;
var enc = new TextEncoder();
function toHex(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, "0");
  return s;
}
function toB64(b) {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}
function fromB64(s) {
  const bin = atob(s);
  const b = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function acak(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}
function pinValid(pin) {
  return typeof pin === "string" && new RegExp("^\\d{" + PANJANG_PIN + "}$").test(pin);
}
async function pbkdf2Hex(pin, saltB64, pepper) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pin + pepper), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromB64(saltB64), iterations: PBKDF2_ITER },
    key,
    256
  );
  return toHex(bits);
}
async function buatCatatanPin(pin, pepper) {
  const salt = toB64(acak(16));
  return { algo: "pbkdf2", salt, pin_hash: await pbkdf2Hex(pin, salt, pepper) };
}
async function periksaPin(pin, rec, pepper) {
  if (rec.algo !== "pbkdf2" || !rec.salt) return false;
  return timingSafeEqual(await pbkdf2Hex(pin, rec.salt, pepper), rec.pin_hash);
}
async function hmacHex(kunci, pesan) {
  const k = await crypto.subtle.importKey("raw", enc.encode(kunci), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", k, enc.encode(pesan)));
}
async function buatToken(profileId, saltPin, kunci, nowMs, hari) {
  const exp = Math.floor(nowMs / 1e3) + hari * 86400;
  const sig = await hmacHex(kunci, `${profileId}.${exp}.${saltPin}`);
  return { token: `v1.${exp}.${sig}`, exp };
}
async function periksaToken(token, profileId, saltPin, kunci, nowMs) {
  if (typeof token !== "string" || token.length > 200 || !saltPin) return false;
  const bagian = token.split(".");
  if (bagian.length !== 3 || bagian[0] !== "v1" || !/^\d{1,12}$/.test(bagian[1]) || !/^[0-9a-f]{64}$/.test(bagian[2])) return false;
  const exp = Number(bagian[1]);
  if (exp * 1e3 <= nowMs) return false;
  return timingSafeEqual(await hmacHex(kunci, `${profileId}.${exp}.${saltPin}`), bagian[2]);
}
function kodeAcak8() {
  let s = "";
  while (s.length < 8) {
    const b = acak(1)[0];
    if (b < 250) s += String(b % 10);
  }
  return s;
}
function hashKodeReset(profileId, kode, pepper) {
  return hmacHex(pepper, `resetpin.${profileId}.${kode}`);
}

// ../core/functions/vault/kebijakan.ts
var ANGKA = ["maks_salah_pin", "kunci_menit", "sesi_hari", "kode_reset_menit", "kode_reset_maks_salah"];
function uraiKebijakan(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return { ok: false, bidang: "keamanan" };
  const o = v;
  for (const k of ANGKA) {
    const x = o[k];
    if (typeof x !== "number" || !Number.isInteger(x) || x < 1 || x > 1e5) return { ok: false, bidang: k };
  }
  if (typeof o.pendaftaran_terbuka !== "boolean") return { ok: false, bidang: "pendaftaran_terbuka" };
  return { ok: true, kebijakan: o };
}

// ../core/functions/vault/logic.ts
var ok = (x = {}) => ({ ok: true, ...x });
var gagal = (error, x = {}) => ({ ok: false, error, ...x });
var RE_USERNAME = /^[A-Za-z0-9_.-]{3,32}$/;
var RE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var KUNCI_PENGATURAN = /* @__PURE__ */ new Set(["kebijakan_ilmu", "keamanan", "akun_khusus", "identitas", "token", "ekonomi", "poin_dan_pangkat", "keanggotaan", "tugas", "kontak"]);
var TINGKAT = { anggota: 1, pengurus: 2, admin: 3 };
function profilAman(p) {
  return { id: p.id, username: p.username, role: p.role, bio: p.bio, avatar_url: p.avatar_url, dibuat: p.dibuat };
}
async function muatKebijakan(d) {
  const r = uraiKebijakan(await d.repo.ambilPengaturan("keamanan"));
  if (!r.ok) return { gagal: gagal("keamanan_belum_dikonfigurasi", { bidang: r.bidang }) };
  return { k: r.kebijakan };
}
async function catat(d, id, aksi, berhasil) {
  try {
    await d.repo.catatAkses(id, aksi, berhasil);
  } catch (e) {
    console.error("catatAkses:", e);
  }
}
async function sesiBaru(p, d, k) {
  const pin = await d.repo.ambilPin(p.id);
  if (!pin || !pin.salt) return null;
  return await buatToken(p.id, pin.salt, d.sesiKunci, d.now(), k.sesi_hari);
}
async function autentikasi(body, d) {
  const id = body.profile_id;
  if (typeof id !== "string" || !RE_ID.test(id)) return { gagal: gagal("sesi_tidak_valid") };
  const pin = await d.repo.ambilPin(id);
  if (!pin || !await periksaToken(body.token, id, pin.salt, d.sesiKunci, d.now())) return { gagal: gagal("sesi_tidak_valid") };
  const profil = await d.repo.ambilProfil(id);
  return profil ? { profil } : { gagal: gagal("sesi_tidak_valid") };
}
async function verifikasiPin(profil, pin, d, k) {
  if (!pinValid(pin)) return gagal("format_pin_salah");
  const baris = await d.repo.ambilPin(profil.id);
  if (!baris) return gagal("belum_punya_pin");
  const now = d.now();
  if (baris.locked_until && Date.parse(baris.locked_until) > now) {
    return gagal("terkunci", { coba_lagi_menit: Math.ceil((Date.parse(baris.locked_until) - now) / 6e4) });
  }
  if (await periksaPin(pin, baris, d.pepper)) {
    if (baris.fails > 0 || baris.locked_until) await d.repo.setGagalPin(profil.id, 0, null);
    return ok();
  }
  const fails = baris.fails + 1;
  if (fails >= k.maks_salah_pin) {
    await d.repo.setGagalPin(profil.id, 0, new Date(now + k.kunci_menit * 6e4).toISOString());
    return gagal("terkunci", { coba_lagi_menit: k.kunci_menit });
  }
  await d.repo.setGagalPin(profil.id, fails, null);
  return gagal("pin_salah", { sisa: k.maks_salah_pin - fails });
}
function usernameDari(body) {
  const u = body.username;
  return typeof u === "string" && u.length <= 100 ? u.trim() : null;
}
async function handle(action, body, d) {
  switch (action) {
    case "check": {
      const u = usernameDari(body);
      if (!u) return ok({ exists: false });
      return ok({ exists: !!await d.repo.cariProfilByUsername(u) });
    }
    case "daftar": {
      const m = await muatKebijakan(d);
      if ("gagal" in m) return m.gagal;
      if (!m.k.pendaftaran_terbuka) return gagal("pendaftaran_ditutup");
      const u = usernameDari(body);
      if (!u || !RE_USERNAME.test(u)) return gagal("username_tidak_valid");
      if (!pinValid(body.pin)) return gagal("format_pin_salah");
      if (await d.repo.cariProfilByUsername(u)) return gagal("username_dipakai");
      let profil;
      try {
        profil = await d.repo.daftarkan(u, await buatCatatanPin(body.pin, d.pepper));
      } catch (e) {
        if (e instanceof Error && e.message === "username_dipakai") return gagal("username_dipakai");
        throw e;
      }
      await catat(d, profil.id, "daftar", true);
      const sesi = await sesiBaru(profil, d, m.k);
      return ok({ profile: profilAman(profil), ...sesi ? { session: sesi } : {} });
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
      return ok({ profile: profilAman(profil), ...sesi ? { session: sesi } : {} });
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
      if (typeof data !== "string" || data.length > 14e3 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data)) return gagal("avatar_tidak_valid");
      const unggah = d.unggahAvatar;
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
      await d.repo.simpanPin(a.profil.id, await buatCatatanPin(body.pin_baru, d.pepper));
      const sesi = await sesiBaru(a.profil, d, m.k);
      return ok(sesi ? { session: sesi } : {});
    }
    case "profil_ubah": {
      const a = await autentikasi(body, d);
      if ("gagal" in a) return a.gagal;
      const ubah = {};
      if (body.bio !== void 0) {
        if (typeof body.bio !== "string" || body.bio.length > 500) return gagal("bio_tidak_valid");
        ubah.bio = body.bio;
      }
      if (body.avatar_url !== void 0) {
        const v = body.avatar_url;
        if (v !== null && (typeof v !== "string" || v.length > 500 || !/^https:\/\//.test(v))) return gagal("avatar_tidak_valid");
        ubah.avatar_url = v;
      }
      const kontak = {};
      if (body.email !== void 0) {
        const v = body.email;
        if (v !== null && (typeof v !== "string" || v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))) return gagal("email_tidak_valid");
        kontak.email = v;
      }
      if (body.no_hp !== void 0) {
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
      const butuhAdmin = target.role !== "anggota";
      if (butuhAdmin && (a.profil.role !== "admin" || target.id === a.profil.id)) return gagal("izin_ditolak");
      const kode = kodeAcak8();
      const kedaluwarsa = new Date(d.now() + m.k.kode_reset_menit * 6e4).toISOString();
      await d.repo.simpanKodeReset({ profile_id: target.id, kode_hash: await hashKodeReset(target.id, kode, d.pepper), kedaluwarsa_pada: kedaluwarsa, fails: 0, dibuat_oleh: a.profil.id });
      await catat(d, a.profil.id, "buat_kode_reset", true);
      return ok({ username: target.username, kode, berlaku_menit: m.k.kode_reset_menit, kedaluwarsa_pada: kedaluwarsa });
    }
    case "pakai_kode_reset": {
      const m = await muatKebijakan(d);
      if ("gagal" in m) return m.gagal;
      if (!pinValid(body.pin_baru)) return gagal("format_pin_salah");
      const umum = gagal("kode_tidak_valid");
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
      await d.repo.simpanPin(profil.id, await buatCatatanPin(body.pin_baru, d.pepper));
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
        const r = uraiKebijakan(v);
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

// ../core/functions/vault/repo_supabase.ts
var KOLOM_PROFIL = "id, username, role, bio, avatar_url, dibuat";
function ambil(r, konteks) {
  if (r.error) throw new Error(`${konteks}: ${r.error.message}`);
  return r.data;
}
var loloskan = (u) => u.replace(/[\\%_]/g, (c) => "\\" + c);
function repoSupabase(db) {
  return {
    async ambilPengaturan(key) {
      const r = await db.from("app_settings").select("value").eq("key", key).maybeSingle();
      const baris = ambil(r, "ambilPengaturan");
      return baris ? baris.value : null;
    },
    async simpanPengaturan(key, value, oleh) {
      const r = await db.from("app_settings").upsert({ key, value, updated_at: (/* @__PURE__ */ new Date()).toISOString(), updated_by: oleh });
      if (r.error) throw new Error("simpanPengaturan: " + r.error.message);
    },
    async cariProfilByUsername(username) {
      const r = await db.from("profiles").select(KOLOM_PROFIL).ilike("username", loloskan(username)).limit(5);
      const baris = ambil(r, "cariProfil") ?? [];
      return baris.find((p) => p.username.toLowerCase() === username.toLowerCase()) ?? null;
    },
    async ambilProfil(id) {
      const r = await db.from("profiles").select(KOLOM_PROFIL).eq("id", id).maybeSingle();
      return ambil(r, "ambilProfil");
    },
    async daftarkan(username, rec) {
      const r = await db.rpc("akun_daftar", { p_username: username, p_algo: rec.algo, p_salt: rec.salt, p_pin_hash: rec.pin_hash });
      if (r.error) {
        if (r.error.code === "23505") throw new Error("username_dipakai");
        throw new Error("daftarkan: " + r.error.message);
      }
      return r.data;
    },
    async ubahProfil(id, ubah) {
      const r = await db.from("profiles").update(ubah).eq("id", id).select(KOLOM_PROFIL).single();
      return ambil(r, "ubahProfil");
    },
    async simpanKontak(id, kontak) {
      const r = await db.from("profil_kontak").upsert({ profile_id: id, ...kontak, diubah: (/* @__PURE__ */ new Date()).toISOString() });
      if (r.error) throw new Error("simpanKontak: " + r.error.message);
    },
    async ambilPin(id) {
      const r = await db.from("pin_secrets").select("profile_id, algo, salt, pin_hash, fails, locked_until").eq("profile_id", id).maybeSingle();
      return ambil(r, "ambilPin");
    },
    async simpanPin(id, rec) {
      const r = await db.from("pin_secrets").upsert({
        profile_id: id,
        algo: rec.algo,
        salt: rec.salt,
        pin_hash: rec.pin_hash,
        fails: 0,
        locked_until: null,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (r.error) throw new Error("simpanPin: " + r.error.message);
    },
    async setGagalPin(id, fails, lockedUntil) {
      const r = await db.from("pin_secrets").update({ fails, locked_until: lockedUntil }).eq("profile_id", id);
      if (r.error) throw new Error("setGagalPin: " + r.error.message);
    },
    async ambilKodeReset(id) {
      const r = await db.from("pin_reset_codes").select("profile_id, kode_hash, kedaluwarsa_pada, fails").eq("profile_id", id).maybeSingle();
      return ambil(r, "ambilKodeReset");
    },
    async simpanKodeReset(row) {
      const r = await db.from("pin_reset_codes").upsert({
        profile_id: row.profile_id,
        kode_hash: row.kode_hash,
        kedaluwarsa_pada: row.kedaluwarsa_pada,
        fails: row.fails,
        dibuat_oleh: row.dibuat_oleh,
        created_at: (/* @__PURE__ */ new Date()).toISOString()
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
    async catatAkses(id, aksi, ok2) {
      const r = await db.from("log_akses").insert({ profile_id: id, aksi, ok: ok2 });
      if (r.error) throw new Error("catatAkses: " + r.error.message);
    }
  };
}

// ../core/functions/_bersama/http.ts
var MAKS_BADAN = 16 * 1024;
function daftarAsal(nilai) {
  return (nilai ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}
function kepala(req, asalDiizinkan) {
  const asal2 = req.headers.get("origin") ?? "";
  const h = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info"
  };
  if (asal2 && asalDiizinkan.includes(asal2)) h["Access-Control-Allow-Origin"] = asal2;
  return h;
}
function jawab(req, asalDiizinkan, status, isi) {
  return new Response(JSON.stringify(isi), {
    status,
    headers: { ...kepala(req, asalDiizinkan), "content-type": "application/json", "cache-control": "no-store" }
  });
}
async function bacaBadan(req, asalDiizinkan) {
  const teks = await req.text();
  if (teks.length > MAKS_BADAN) return { galat: jawab(req, asalDiizinkan, 413, { ok: false, error: "permintaan_terlalu_besar" }) };
  let masuk;
  try {
    masuk = JSON.parse(teks);
  } catch {
    return { galat: jawab(req, asalDiizinkan, 400, { ok: false, error: "permintaan_tidak_valid" }) };
  }
  if (!masuk || typeof masuk !== "object" || Array.isArray(masuk)) {
    return { galat: jawab(req, asalDiizinkan, 400, { ok: false, error: "permintaan_tidak_valid" }) };
  }
  return { badan: masuk };
}
var STATUS_GALAT = {
  sesi_tidak_valid: 401,
  izin_ditolak: 403,
  tidak_ditemukan: 404,
  terkunci: 429,
  keamanan_belum_dikonfigurasi: 503
};
function statusDari(res) {
  return res.ok ? 200 : STATUS_GALAT[res.error ?? ""] ?? 400;
}

// ../core/functions/_bersama/env.ts
function ambilKunciServer(baca) {
  const baru = baca("SUPABASE_SECRET_KEYS");
  if (baru) {
    try {
      const peta = JSON.parse(baru);
      const k = typeof peta.default === "string" ? peta.default : Object.values(peta).find((v) => typeof v === "string");
      if (k) return k;
    } catch {
    }
  }
  return baca("SUPABASE_SERVICE_ROLE_KEY") || null;
}

// ../core/functions/vault/index.ts
var MIN_RAHASIA = 32;
var asal = daftarAsal(Deno.env.get("ALLOWED_ORIGINS"));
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
    const unggahAvatar = async (id, isi) => {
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
    console.error("vault:", e instanceof Error ? e.message : "galat tak dikenal");
    return jawab(req, asal, 500, { ok: false, error: "galat_server" });
  }
});
