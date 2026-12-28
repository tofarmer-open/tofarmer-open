// DIHASILKAN OTOMATIS dari core/functions/aksi/ oleh tools/bangun_dashboard.mjs. Jangan disunting di sini.
// Tempel seluruh isi berkas ini ke editor Edge Function di Dashboard Supabase (satu berkas).


// ../core/functions/aksi/index.ts
import { createClient } from "npm:@supabase/supabase-js@2";

// ../core/functions/vault/lib.ts
var enc = new TextEncoder();
function toHex(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, "0");
  return s;
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function hmacHex(kunci, pesan) {
  const k = await crypto.subtle.importKey("raw", enc.encode(kunci), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", k, enc.encode(pesan)));
}
async function periksaToken(token, profileId, saltPin, kunci, nowMs) {
  if (typeof token !== "string" || token.length > 200 || !saltPin) return false;
  const bagian = token.split(".");
  if (bagian.length !== 3 || bagian[0] !== "v1" || !/^\d{1,12}$/.test(bagian[1]) || !/^[0-9a-f]{64}$/.test(bagian[2])) return false;
  const exp = Number(bagian[1]);
  if (exp * 1e3 <= nowMs) return false;
  return timingSafeEqual(await hmacHex(kunci, `${profileId}.${exp}.${saltPin}`), bagian[2]);
}

// ../core/functions/vault/logic.ts
var gagal = (error, x = {}) => ({ ok: false, error, ...x });
var RE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function autentikasi(body, d) {
  const id = body.profile_id;
  if (typeof id !== "string" || !RE_ID.test(id)) return { gagal: gagal("sesi_tidak_valid") };
  const pin = await d.repo.ambilPin(id);
  if (!pin || !await periksaToken(body.token, id, pin.salt, d.sesiKunci, d.now())) return { gagal: gagal("sesi_tidak_valid") };
  const profil = await d.repo.ambilProfil(id);
  return profil ? { profil } : { gagal: gagal("sesi_tidak_valid") };
}

// ../core/functions/aksi/logic.ts
var ok = (x = {}) => ({ ok: true, ...x });
var gagal2 = (error, x = {}) => ({ ok: false, error, ...x });
var bulatPositif = (v) => typeof v === "number" && Number.isInteger(v) && v > 0 && v < 2 ** 53;
function urlHttps(v) {
  if (typeof v !== "string" || v.length > 500) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}
async function jalankan(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Error && e.message === "tidak_ditemukan") return gagal2("tidak_ditemukan");
    throw e;
  }
}
async function handleAksi(action, body, d) {
  if (!["kirim", "hapus", "komentar", "reaksi", "pesan_daftar", "pesan_kirim", "pesan_dibaca", "draf_baca", "draf_simpan", "draf_hapus", "ilmu_ajukan", "ilmu_dukung", "ubah", "gambar_url", "komentar_ubah"].includes(action)) return gagal2("aksi_tidak_dikenal");
  const a = await autentikasi(body, d);
  if ("gagal" in a) return a.gagal;
  const pid = a.profil.id;
  switch (action) {
    case "kirim": {
      const pilar = body.pilar_aksi;
      if (typeof pilar !== "number" || !Number.isInteger(pilar) || pilar < 1 || pilar > 5) return gagal2("pilar_tidak_valid");
      const judul = typeof body.judul_aksi === "string" ? body.judul_aksi.trim() : "";
      if (judul.length < 1 || judul.length > 140) return gagal2("judul_tidak_valid");
      const deskripsi = body.deskripsi_proses === void 0 ? "" : body.deskripsi_proses;
      if (typeof deskripsi !== "string" || deskripsi.length > 5e3) return gagal2("deskripsi_tidak_valid");
      const media = body.media_url === void 0 || body.media_url === null ? null : body.media_url;
      if (media !== null && !urlHttps(media)) return gagal2("media_tidak_valid");
      const privat = body.is_private === void 0 ? false : body.is_private;
      if (typeof privat !== "boolean") return gagal2("privat_tidak_valid");
      const aksi = await d.aksi.kirim(pid, pilar, judul, deskripsi, media, privat);
      return ok({ aksi });
    }
    case "ubah": {
      if (!bulatPositif(body.id)) return gagal2("id_tidak_valid");
      const teks = typeof body.deskripsi_proses === "string" ? body.deskripsi_proses.trim() : "";
      if (teks.length < 1 || teks.length > 5e3) return gagal2("deskripsi_tidak_valid");
      return await d.aksi.ubah(pid, body.id, teks) ? ok() : gagal2("tidak_ditemukan");
    }
    case "komentar_ubah": {
      if (!bulatPositif(body.id)) return gagal2("id_tidak_valid");
      const isi = typeof body.isi === "string" ? body.isi.trim() : "";
      if (isi.length < 1 || isi.length > 1e3) return gagal2("komentar_tidak_valid");
      return await d.aksi.komentarUbah(pid, body.id, isi) ? ok() : gagal2("tidak_ditemukan");
    }
    // Alamat unggah sekali pakai untuk foto postingan; berkas dikirim langsung dari browser ke Storage.
    case "gambar_url": {
      const buat = d.urlGambar;
      if (!buat) return gagal2("aksi_tidak_dikenal");
      return ok({ ...await buat(pid) });
    }
    case "hapus": {
      if (!bulatPositif(body.id)) return gagal2("id_tidak_valid");
      return await d.aksi.hapus(pid, body.id) ? ok({ dihapus: true }) : gagal2("tidak_ditemukan");
    }
    // Pesan pribadi antar warga. Pengirim dan pemilik kotak selalu diambil dari sesi.
    case "pesan_daftar": {
      const lewati = body.lewati === void 0 ? 0 : body.lewati;
      if (typeof lewati !== "number" || !Number.isInteger(lewati) || lewati < 0 || lewati > 1e5) return gagal2("id_tidak_valid");
      return ok({ ...await d.aksi.pesanDaftar(pid, lewati) });
    }
    case "pesan_kirim": {
      const tujuan = typeof body.username === "string" ? body.username.trim().replace(/^@/, "") : "";
      const isi = typeof body.isi === "string" ? body.isi.trim() : "";
      if (tujuan.length < 1 || tujuan.length > 50) return gagal2("tidak_ditemukan");
      if (isi.length < 1 || isi.length > 1e3) return gagal2("komentar_tidak_valid");
      return jalankan(async () => {
        await d.aksi.pesanKirim(pid, tujuan, isi);
        return ok();
      });
    }
    case "pesan_dibaca": {
      await d.aksi.pesanDibaca(pid);
      return ok();
    }
    // Sumbang Ilmu: draf pribadi, pengajuan, dan dukungan. Penghitungan suara dilakukan database.
    case "draf_baca": {
      return ok({ draf: await d.aksi.drafBaca(pid) });
    }
    case "draf_simpan": {
      const data = body.data, gate = body.gate;
      if (!data || typeof data !== "object" || Array.isArray(data) || JSON.stringify(data).length > 12e3) return gagal2("deskripsi_tidak_valid");
      if (typeof gate !== "number" || !Number.isInteger(gate) || gate < 0 || gate > 6) return gagal2("id_tidak_valid");
      await d.aksi.drafSimpan(pid, data, gate);
      return ok();
    }
    case "draf_hapus": {
      await d.aksi.drafHapus(pid);
      return ok();
    }
    case "ilmu_ajukan": {
      const judul = typeof body.judul === "string" ? body.judul.trim() : "";
      const proses = typeof body.proses === "string" ? body.proses.trim() : "";
      const pilar = body.pilar_aksi === void 0 ? null : body.pilar_aksi;
      if (judul.length < 1 || judul.length > 140) return gagal2("judul_tidak_valid");
      if (proses.length < 1 || proses.length > 5e3) return gagal2("deskripsi_tidak_valid");
      if (pilar !== null && (typeof pilar !== "number" || !Number.isInteger(pilar) || pilar < 1 || pilar > 5)) return gagal2("pilar_tidak_valid");
      await d.aksi.ilmuAjukan(pid, judul, proses, pilar);
      return ok();
    }
    case "ilmu_dukung": {
      if (typeof body.ilmu_id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.ilmu_id)) return gagal2("id_tidak_valid");
      return ok({ hasil: await d.aksi.ilmuDukung(body.ilmu_id, pid) });
    }
    case "komentar": {
      if (!bulatPositif(body.contribution_id)) return gagal2("id_tidak_valid");
      const isi = typeof body.isi === "string" ? body.isi.trim() : "";
      if (isi.length < 1 || isi.length > 1e3) return gagal2("komentar_tidak_valid");
      return jalankan(async () => ok({ komentar: await d.aksi.komentar(pid, body.contribution_id, isi) }));
    }
    case "reaksi": {
      if (body.jenis !== "aksi") return gagal2("jenis_tidak_valid");
      if (body.tipe !== "sruput" && body.tipe !== "cangkul") return gagal2("tipe_tidak_valid");
      if (!bulatPositif(Number(body.konten_id)) || !/^\d{1,15}$/.test(String(body.konten_id))) return gagal2("id_tidak_valid");
      return jalankan(async () => ok({ hasil: await d.aksi.reaksi(pid, "aksi", String(body.konten_id), body.tipe) }));
    }
  }
  return gagal2("aksi_tidak_dikenal");
}

// ../core/functions/aksi/repo_supabase.ts
function periksa(r, konteks) {
  if (r.error) {
    if (r.error.message.includes("aksi tidak ditemukan")) throw new Error("tidak_ditemukan");
    throw new Error(`${konteks}: ${r.error.message}`);
  }
  return r.data;
}
function aksiSupabase(db) {
  return {
    async kirim(profileId, pilar, judul, deskripsi, media, privat) {
      return periksa(await db.rpc("aksi_kirim", { p_profile_id: profileId, p_pilar: pilar, p_judul: judul, p_deskripsi: deskripsi, p_media: media, p_privat: privat }), "kirim");
    },
    async hapus(profileId, id) {
      return periksa(await db.rpc("aksi_hapus", { p_profile_id: profileId, p_id: id }), "hapus") === true;
    },
    async pesanDaftar(profileId, lewati) {
      const pesan = periksa(await db.from("pesan_warga").select("id,pengirim_id,penerima_id,isi_pesan,sudah_dibaca,dibuat").or(`penerima_id.eq.${profileId},pengirim_id.eq.${profileId}`).order("dibuat", { ascending: false }).range(lewati, lewati + 19), "pesan_daftar");
      const belum = periksa(await db.from("pesan_warga").select("id").eq("penerima_id", profileId).eq("sudah_dibaca", false).limit(100), "pesan_hitung");
      return { pesan: pesan ?? [], belum: belum?.length ?? 0 };
    },
    async pesanKirim(profileId, username, isi) {
      const tujuan = periksa(await db.from("profiles").select("id").ilike("username", username.replace(/[\\%_]/g, "\\$&")).maybeSingle(), "pesan_tujuan");
      if (!tujuan) throw new Error("tidak_ditemukan");
      periksa(await db.from("pesan_warga").insert({ pengirim_id: profileId, penerima_id: tujuan.id, isi_pesan: isi }), "pesan_kirim");
    },
    async pesanDibaca(profileId) {
      periksa(await db.from("pesan_warga").update({ sudah_dibaca: true }).eq("penerima_id", profileId).eq("sudah_dibaca", false), "pesan_dibaca");
    },
    async ubah(profileId, id, teks) {
      const baris = periksa(await db.from("contributions").update({ deskripsi_proses: teks }).eq("id", id).eq("profile_id", profileId).select("id"), "ubah");
      return (baris?.length ?? 0) > 0;
    },
    async komentarUbah(profileId, id, isi) {
      const baris = periksa(await db.from("comments").update({ isi }).eq("id", id).eq("profile_id", profileId).select("id"), "komentar_ubah");
      return (baris?.length ?? 0) > 0;
    },
    async drafBaca(profileId) {
      return periksa(await db.from("ilmu_draf").select("progres_data,gate_selesai").eq("profile_id", profileId).maybeSingle(), "draf_baca");
    },
    async drafSimpan(profileId, data, gate) {
      periksa(await db.from("ilmu_draf").upsert({ profile_id: profileId, progres_data: data, gate_selesai: gate, diubah: (/* @__PURE__ */ new Date()).toISOString() }), "draf_simpan");
    },
    async drafHapus(profileId) {
      periksa(await db.from("ilmu_draf").delete().eq("profile_id", profileId), "draf_hapus");
    },
    async ilmuAjukan(profileId, judul, proses, pilar) {
      periksa(await db.from("ilmu").insert({ pembuat_id: profileId, judul, proses, pilar_aksi: pilar }), "ilmu_ajukan");
    },
    async ilmuDukung(ilmuId, profileId) {
      return periksa(await db.rpc("ilmu_dukung", { p_ilmu_id: ilmuId, p_profile_id: profileId }), "ilmu_dukung");
    },
    async komentar(profileId, contributionId, isi) {
      return periksa(await db.rpc("komentar_tambah", { p_profile_id: profileId, p_contribution_id: contributionId, p_isi: isi }), "komentar");
    },
    async reaksi(profileId, jenis, kontenId, tipe) {
      return periksa(await db.rpc("reaksi_set", { p_profile_id: profileId, p_jenis: jenis, p_konten_id: kontenId, p_tipe: tipe }), "reaksi");
    }
  };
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

// ../core/functions/aksi/index.ts
var asal = daftarAsal(Deno.env.get("ALLOWED_ORIGINS"));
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
    const urlGambar = async (id) => {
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
