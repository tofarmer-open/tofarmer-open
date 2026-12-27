// Logika aksi Core: kirim aksi, hapus, komentar, reaksi. Identitas dibuktikan lewat sesi vault; tidak pernah dari isi permintaan.
import { autentikasi } from "../vault/logic.ts";
import type { DepsAksi } from "./repo.ts";

export type Res = { ok: true; [k: string]: unknown } | { ok: false; error: string; [k: string]: unknown };
type Badan = Record<string, unknown>;

const ok = (x: Record<string, unknown> = {}): Res => ({ ok: true, ...x });
const gagal = (error: string, x: Record<string, unknown> = {}): Res => ({ ok: false, error, ...x });

const bulatPositif = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0 && v < 2 ** 53;

function urlHttps(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 500) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}

async function jalankan(fn: () => Promise<Res>): Promise<Res> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Error && e.message === "tidak_ditemukan") return gagal("tidak_ditemukan");
    throw e;
  }
}

export async function handleAksi(action: unknown, body: Badan, d: DepsAksi): Promise<Res> {
  if (!["kirim", "hapus", "komentar", "reaksi", "pesan_daftar", "pesan_kirim", "pesan_dibaca"].includes(action as string)) return gagal("aksi_tidak_dikenal");
  const a = await autentikasi(body, d);
  if ("gagal" in a) return a.gagal;
  const pid = a.profil.id;

  switch (action) {
    case "kirim": {
      const pilar = body.pilar_aksi;
      if (typeof pilar !== "number" || !Number.isInteger(pilar) || pilar < 1 || pilar > 5) return gagal("pilar_tidak_valid");
      const judul = typeof body.judul_aksi === "string" ? body.judul_aksi.trim() : "";
      if (judul.length < 1 || judul.length > 140) return gagal("judul_tidak_valid");
      const deskripsi = body.deskripsi_proses === undefined ? "" : body.deskripsi_proses;
      if (typeof deskripsi !== "string" || deskripsi.length > 5000) return gagal("deskripsi_tidak_valid");
      const media = body.media_url === undefined || body.media_url === null ? null : body.media_url;
      if (media !== null && !urlHttps(media)) return gagal("media_tidak_valid");
      const privat = body.is_private === undefined ? false : body.is_private;
      if (typeof privat !== "boolean") return gagal("privat_tidak_valid");
      const aksi = await d.aksi.kirim(pid, pilar, judul, deskripsi, media as string | null, privat);
      return ok({ aksi });
    }

    case "hapus": {
      if (!bulatPositif(body.id)) return gagal("id_tidak_valid");
      return (await d.aksi.hapus(pid, body.id)) ? ok({ dihapus: true }) : gagal("tidak_ditemukan");
    }

    // Pesan pribadi antar warga. Pengirim dan pemilik kotak selalu diambil dari sesi.
    case "pesan_daftar": {
      const lewati = body.lewati === undefined ? 0 : body.lewati;
      if (typeof lewati !== "number" || !Number.isInteger(lewati) || lewati < 0 || lewati > 100000) return gagal("id_tidak_valid");
      return ok({ ...(await d.aksi.pesanDaftar(pid, lewati)) });
    }

    case "pesan_kirim": {
      const tujuan = typeof body.username === "string" ? body.username.trim().replace(/^@/, "") : "";
      const isi = typeof body.isi === "string" ? body.isi.trim() : "";
      if (tujuan.length < 1 || tujuan.length > 50) return gagal("tidak_ditemukan");
      if (isi.length < 1 || isi.length > 1000) return gagal("komentar_tidak_valid");
      return jalankan(async () => { await d.aksi.pesanKirim(pid, tujuan, isi); return ok(); });
    }

    case "pesan_dibaca": {
      await d.aksi.pesanDibaca(pid);
      return ok();
    }

    case "komentar": {
      if (!bulatPositif(body.contribution_id)) return gagal("id_tidak_valid");
      const isi = typeof body.isi === "string" ? body.isi.trim() : "";
      if (isi.length < 1 || isi.length > 1000) return gagal("komentar_tidak_valid");
      return jalankan(async () => ok({ komentar: await d.aksi.komentar(pid, body.contribution_id as number, isi) }));
    }

    case "reaksi": {
      if (body.jenis !== "aksi") return gagal("jenis_tidak_valid");
      if (body.tipe !== "sruput" && body.tipe !== "cangkul") return gagal("tipe_tidak_valid");
      if (!bulatPositif(Number(body.konten_id)) || !/^\d{1,15}$/.test(String(body.konten_id))) return gagal("id_tidak_valid");
      return jalankan(async () => ok({ hasil: await d.aksi.reaksi(pid, "aksi", String(body.konten_id), body.tipe as "sruput" | "cangkul") }));
    }
  }
  return gagal("aksi_tidak_dikenal");
}
