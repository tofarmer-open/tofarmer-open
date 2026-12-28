// Klien Core tanpa dependensi dan tanpa DOM. Memanggil Edge Function (vault, aksi) dan membaca data publik lewat PostgREST.
// Semua penulisan lewat fungsi server bertoken sesi; halaman tidak pernah menulis langsung ke tabel.

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KUNCI_SESI = "tofarmer.sesi";

export const PESAN = {
  belum_masuk: "Silakan masuk dulu.",
  sesi_tidak_valid: "Sesi berakhir. Silakan masuk lagi.",
  izin_ditolak: "Kamu tidak punya izin untuk ini.",
  tidak_ditemukan: "Tidak ditemukan.",
  terkunci: "Terlalu banyak percobaan salah. Coba lagi nanti.",
  keamanan_belum_dikonfigurasi: "Sistem belum selesai disiapkan oleh pengelola.",
  username_tidak_valid: "Nama pengguna 3 sampai 32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.",
  username_dipakai: "Nama pengguna sudah dipakai.",
  format_pin_salah: "PIN harus 6 digit angka.",
  pin_salah: "PIN salah.",
  pin_baru_sama: "PIN baru harus berbeda dari PIN lama.",
  kredensial_salah: "Nama pengguna atau PIN salah.",
  pendaftaran_ditutup: "Pendaftaran sedang ditutup.",
  belum_punya_pin: "Akun ini belum punya PIN.",
  kode_tidak_valid: "Kode tidak valid atau sudah kedaluwarsa.",
  aksi_tidak_dikenal: "Perintah tidak dikenal.",
  bio_tidak_valid: "Bio terlalu panjang (maksimal 500 karakter).",
  avatar_tidak_valid: "Alamat foto harus berawalan https://.",
  email_tidak_valid: "Alamat email tidak valid.",
  no_hp_tidak_valid: "Nomor ponsel tidak valid.",
  kunci_tidak_dikenal: "Pengaturan tidak dikenal.",
  nilai_tidak_valid: "Nilai tidak valid.",
  kebijakan_tidak_valid: "Kebijakan keamanan tidak valid.",
  pilar_tidak_valid: "Pilih salah satu dari lima pilar.",
  judul_tidak_valid: "Judul wajib diisi (maksimal 140 karakter).",
  deskripsi_tidak_valid: "Uraian terlalu panjang (maksimal 5000 karakter).",
  media_tidak_valid: "Alamat gambar harus berawalan https://.",
  privat_tidak_valid: "Pilihan privat tidak valid.",
  id_tidak_valid: "Data tidak valid.",
  komentar_tidak_valid: "Komentar wajib diisi (maksimal 1000 karakter).",
  jenis_tidak_valid: "Jenis konten tidak valid.",
  tipe_tidak_valid: "Jenis reaksi tidak valid.",
  permintaan_tidak_valid: "Permintaan tidak valid.",
  permintaan_terlalu_besar: "Permintaan terlalu besar.",
  metode_tidak_diizinkan: "Permintaan tidak diizinkan.",
  konfigurasi_server: "Server belum dikonfigurasi lengkap. Hubungi pengelola.",
  galat_server: "Terjadi kesalahan di server. Coba lagi sebentar lagi.",
  galat_jaringan: "Tidak dapat terhubung. Periksa koneksi internet.",
  galat_baca: "Data tidak dapat dimuat sekarang.",
};

export function pesanGalat(kode, info = {}) {
  let t = PESAN[kode] || "Terjadi kesalahan. Coba lagi.";
  if (kode === "terkunci" && Number.isFinite(info.coba_lagi_menit)) t = `Terlalu banyak percobaan salah. Coba lagi dalam ${info.coba_lagi_menit} menit.`;
  if (kode === "pin_salah" && Number.isFinite(info.sisa)) t = `PIN salah. Sisa percobaan: ${info.sisa}.`;
  return t;
}

export class GalatKlien extends Error {
  constructor(kode, info = {}) {
    super(kode);
    this.kode = kode;
    this.info = info;
    this.pesan = pesanGalat(kode, info);
  }
}

export function buatKlien({ config, fetch: f = globalThis.fetch && globalThis.fetch.bind(globalThis), penyimpanan = null, sekarang = () => Date.now() }) {
  const dasar = String(config?.supabaseUrl || "").replace(/\/+$/, "");
  if (!/^(https:\/\/[^/\s]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(dasar)) throw new Error("supabaseUrl harus alamat https tanpa jalur (http hanya untuk localhost)");
  if (!config.anonKey) throw new Error("anonKey belum diisi");
  const nama = { vault: "vault", aksi: "aksi", ...(config.fungsi || {}) };
  // Kunci publishable baru (sb_publishable_...) dikirim lewat header apikey saja; kunci anon lama (JWT) juga lewat Authorization.
  const kepala = () => (String(config.anonKey).startsWith("eyJ") ? { apikey: config.anonKey, Authorization: `Bearer ${config.anonKey}` } : { apikey: config.anonKey });

  const simpan = (s) => { try { penyimpanan?.setItem(KUNCI_SESI, JSON.stringify(s)); } catch { /* penyimpanan penuh atau diblokir */ } };
  const hapusSesi = () => { try { penyimpanan?.removeItem(KUNCI_SESI); } catch { /* abaikan */ } };
  function sesi() {
    let s;
    try { s = JSON.parse(penyimpanan?.getItem(KUNCI_SESI) || "null"); } catch { s = null; }
    const sah = s && s.profile && RE_UUID.test(s.profile.id || "") && typeof s.token === "string" && Number.isFinite(s.exp) && s.exp * 1000 > sekarang();
    if (!sah) { if (s) hapusSesi(); return null; }
    return s;
  }

  async function panggil(fungsi, aksi, badan = {}) {
    let res, json = null;
    try {
      res = await f(`${dasar}/functions/v1/${nama[fungsi]}`, {
        method: "POST",
        headers: { ...kepala(), "content-type": "application/json" },
        body: JSON.stringify({ action: aksi, ...badan }),
      });
      try { json = await res.json(); } catch { json = null; }
    } catch { throw new GalatKlien("galat_jaringan"); }
    if (!res.ok || !json || json.ok === false) {
      const kode = (json && json.error) || (res.status >= 500 ? "galat_server" : "permintaan_tidak_valid");
      if (kode === "sesi_tidak_valid") hapusSesi();
      throw new GalatKlien(kode, json || {});
    }
    return json;
  }

  function bersesi(badan = {}) {
    const s = sesi();
    if (!s) throw new GalatKlien("belum_masuk");
    return { ...badan, profile_id: s.profile.id, token: s.token };
  }

  async function baca(jalur) {
    let res;
    try { res = await f(`${dasar}/rest/v1/${jalur}`, { headers: kepala() }); } catch { throw new GalatKlien("galat_jaringan"); }
    if (!res.ok) throw new GalatKlien("galat_baca");
    try { return await res.json(); } catch { throw new GalatKlien("galat_baca"); }
  }

  async function masuk(aksi, username, pin) {
    const r = await panggil("vault", aksi, { username, pin });
    if (r.session && r.profile) simpan({ profile: r.profile, token: r.session.token, exp: r.session.exp });
    return r.profile;
  }

  return {
    sesi,
    keluar: hapusSesi,
    check: async (username) => (await panggil("vault", "check", { username })).exists === true,
    daftar: (username, pin) => masuk("daftar", username, pin),
    login: (username, pin) => masuk("login", username, pin),
    // Email dan nomor HP tidak bisa dibaca publik, jadi hanya dikirim bila diisi.
    ubahProfil: async ({ bio, email, no_hp }) => panggil("vault", "profil_ubah", bersesi({ bio, email: email || undefined, no_hp: no_hp || undefined })),
    unggahAvatar: async (data) => panggil("vault", "avatar_unggah", bersesi({ data })),
    gantiPin: async (pinLama, pinBaru) => {
      const r = await panggil("vault", "ganti_pin", bersesi({ pin_lama: pinLama, pin_baru: pinBaru }));
      if (r.session) simpan({ profile: sesi().profile, token: r.session.token, exp: r.session.exp });
    },
    bacaKarya: async (id) => (RE_UUID.test(id) ? baca(`ilmu?select=judul,tahap&pembuat_id=eq.${id}&order=dibuat.desc&limit=50`) : []),
    // Bahan lonceng pemberitahuan: aktivitas warga lain, dibaca dari tabel publik seperti versi live.
    async bacaAktivitas(id) {
      if (!RE_UUID.test(id)) return [];
      const baris = async (jalur) => { try { const r = await baca(jalur); return Array.isArray(r) ? r : []; } catch { return []; } };
      const milik = await baris(`contributions?select=id&profile_id=eq.${id}&order=dibuat.desc&limit=50`);
      const daftarId = milik.map((a) => a.id).filter(Number.isInteger);
      const lain = `=neq.${id}&order=dibuat.desc&limit=5`;
      const [komentar, reaksi, karya, ilmu] = await Promise.all([
        daftarId.length ? baris(`comments?select=profile_id,isi,dibuat&contribution_id=in.(${daftarId})&profile_id${lain}`) : [],
        daftarId.length ? baris(`reaksi?select=profile_id,tipe,dibuat&jenis=eq.aksi&konten_id=in.(${daftarId})&profile_id${lain}`) : [],
        baris(`contributions?select=profile_id,judul_aksi,deskripsi_proses,dibuat&profile_id${lain}`),
        baris(`ilmu?select=pembuat_id,judul,tahap,dibuat&pembuat_id${lain}`),
      ]);
      const potong = (t, n) => String(t || "").slice(0, n);
      return [
        ...komentar.map((c) => ({ oleh: c.profile_id, dibuat: c.dibuat, pesan: `mengomentari catatan karya anda: "${potong(c.isi, 30)}..."` })),
        ...reaksi.map((r) => ({ oleh: r.profile_id, dibuat: r.dibuat, pesan: r.tipe === "sruput" ? "baru saja menyeruput kopi hangat di catatan karya anda ☕" : "datang memberikan bantuan cangkul (sangat menyukai) di ladang karya anda 🌾" })),
        ...karya.map((k) => ({ oleh: k.profile_id, dibuat: k.dibuat, pesan: `baru saja membagikan karya baru: "${potong(k.judul_aksi === "Feed Post" ? k.deskripsi_proses : k.judul_aksi, 40)}"` })),
        ...ilmu.map((i) => ({ oleh: i.pembuat_id, dibuat: i.dibuat, pesan: (i.tahap === "baku" ? "menambahkan ilmu baku baru ke lumbung: " : "mengajukan usulan ilmu baru untuk di-vote bersama: ") + `"${i.judul}"` })),
      ].sort((a, b) => new Date(b.dibuat) - new Date(a.dibuat)).slice(0, 8);
    },
    pesanDaftar: async (lewati = 0) => panggil("aksi", "pesan_daftar", bersesi({ lewati })),
    pesanKirim: async (username, isi) => panggil("aksi", "pesan_kirim", bersesi({ username, isi })),
    pesanDibaca: async () => panggil("aksi", "pesan_dibaca", bersesi({})),
    ubahAksi: async (id, teks) => panggil("aksi", "ubah", bersesi({ id, deskripsi_proses: teks })),
    async unggahGambar(berkas) {
      const r = await panggil("aksi", "gambar_url", bersesi({}));
      const jawab = await fetch(r.url, { method: "PUT", headers: { "content-type": "image/jpeg", apikey: config.anonKey }, body: berkas });
      if (!jawab.ok) throw new Error("unggah gambar gagal");
      return r.publik;
    },
    ubahKomentar: async (id, isi) => panggil("aksi", "komentar_ubah", bersesi({ id, isi })),
    drafBaca: async () => (await panggil("aksi", "draf_baca", bersesi({}))).draf,
    simpanDraf: async (data, gate) => panggil("aksi", "draf_simpan", bersesi({ data, gate })),
    hapusDraf: async () => panggil("aksi", "draf_hapus", bersesi({})),
    ajukanIlmu: async (judul, proses, pilar_aksi) => panggil("aksi", "ilmu_ajukan", bersesi({ judul, proses, pilar_aksi })),
    dukungIlmu: async (id) => panggil("aksi", "ilmu_dukung", bersesi({ ilmu_id: id })),
    bacaIlmu: async () => baca("ilmu?select=id,pembuat_id,judul,proses,tahap,ilmu_dukungan(profile_id)&tahap=neq.arsip&digugurkan_pada=is.null&order=dibuat.desc&limit=100"),
    // Semua metode async: galat (termasuk belum masuk) selalu berupa promise yang ditolak.
    kirimAksi: async (b) => panggil("aksi", "kirim", bersesi({ pilar_aksi: b.pilar_aksi, judul_aksi: b.judul_aksi, deskripsi_proses: b.deskripsi_proses, media_url: b.media_url || null })),
    hapusAksi: async (id) => panggil("aksi", "hapus", bersesi({ id })),
    komentar: async (contributionId, isi) => panggil("aksi", "komentar", bersesi({ contribution_id: contributionId, isi })),
    reaksi: async (kontenId, tipe) => panggil("aksi", "reaksi", bersesi({ jenis: "aksi", konten_id: kontenId, tipe })),

    async bacaFeed({ batas = 20, sebelum = null, profil = null } = {}) {
      if (!Number.isInteger(batas) || batas < 1 || batas > 50) throw new GalatKlien("id_tidak_valid");
      let jalur = `contributions?select=id,profile_id,pilar_aksi,judul_aksi,deskripsi_proses,media_url,sruput_count,cangkul_count,dibuat&order=dibuat.desc&limit=${batas}`;
      if (sebelum) jalur += `&dibuat=lt.${encodeURIComponent(sebelum)}`;
      if (profil && RE_UUID.test(profil)) jalur += `&profile_id=eq.${profil}`;
      const baris = await baca(jalur);
      return penulis(Array.isArray(baris) ? baris : []);
    },
    async bacaWarga() {
      const baris = await baca("profil_publik?select=id,username,bio,avatar_url&limit=1000");
      return Array.isArray(baris) ? baris : [];
    },
    async bacaKomentar(contributionId) {
      if (!Number.isInteger(contributionId) || contributionId < 1) throw new GalatKlien("id_tidak_valid");
      const baris = await baca(`comments?select=id,profile_id,isi,dibuat&contribution_id=eq.${contributionId}&order=dibuat.asc&limit=100`);
      return penulis(Array.isArray(baris) ? baris : []);
    },
  };

  // Menempelkan nama penulis dari view profil_publik (hanya kolom publik).
  async function penulis(baris) {
    const ids = [...new Set(baris.map((b) => b.profile_id))].filter((i) => RE_UUID.test(i));
    let peta = new Map();
    if (ids.length) {
      const profil = await baca(`profil_publik?select=id,username,avatar_url&id=in.(${ids.join(",")})`);
      peta = new Map((Array.isArray(profil) ? profil : []).map((p) => [p.id, p]));
    }
    return baris.map((b) => ({ ...b, penulis: peta.get(b.profile_id) || { id: b.profile_id, username: "anggota", avatar_url: null } }));
  }
}
