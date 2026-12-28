// Antarmuka penyimpanan fungsi `aksi`. Implementasi: repo_supabase.ts (RPC ke fungsi SQL 0009) dan tests/repo_memori.ts.
import type { DepsSesi } from "../vault/repo.ts";

export type Reaksi = "dibuat" | "diganti" | "dihapus";

export interface AksiRepo {
  kirim(profileId: string, pilar: number, judul: string, deskripsi: string, media: string | null, privat: boolean):
    Promise<{ id: number; profile_id: string; pilar_aksi: number; judul_aksi: string; is_private: boolean; dibuat: string; xp_diberi: number }>;
  hapus(profileId: string, id: number): Promise<boolean>;
  komentar(profileId: string, contributionId: number, isi: string): Promise<{ id: number; contribution_id: number; profile_id: string; isi: string; dibuat: string }>; // melempar Error("tidak_ditemukan")
  reaksi(profileId: string, jenis: "aksi", kontenId: string, tipe: "sruput" | "cangkul"): Promise<Reaksi>; // melempar Error("tidak_ditemukan")
  pesanDaftar(profileId: string, lewati: number): Promise<{ pesan: Pesan[]; belum: number }>;
  pesanKirim(profileId: string, username: string, isi: string): Promise<void>; // melempar Error("tidak_ditemukan")
  pesanDibaca(profileId: string): Promise<void>;
  ubah(profileId: string, id: number, teks: string): Promise<boolean>;
  komentarUbah(profileId: string, id: number, isi: string): Promise<boolean>;
  drafBaca(profileId: string): Promise<{ progres_data: Record<string, unknown>; gate_selesai: number } | null>;
  drafSimpan(profileId: string, data: Record<string, unknown>, gate: number): Promise<void>;
  drafHapus(profileId: string): Promise<void>;
  ilmuAjukan(profileId: string, judul: string, proses: string, pilar: number | null): Promise<void>;
  ilmuDukung(ilmuId: string, profileId: string): Promise<string>;
}

export type Pesan = { id: string; pengirim_id: string; penerima_id: string; isi_pesan: string; sudah_dibaca: boolean; dibuat: string };

export type DepsAksi = DepsSesi & { aksi: AksiRepo };
