// Antarmuka penyimpanan fungsi `aksi`. Implementasi: repo_supabase.ts (RPC ke fungsi SQL 0009) dan tests/repo_memori.ts.
import type { DepsSesi } from "../vault/repo.ts";

export type Reaksi = "dibuat" | "diganti" | "dihapus";

export interface AksiRepo {
  kirim(profileId: string, pilar: number, judul: string, deskripsi: string, media: string | null, privat: boolean):
    Promise<{ id: number; profile_id: string; pilar_aksi: number; judul_aksi: string; is_private: boolean; dibuat: string; xp_diberi: number }>;
  hapus(profileId: string, id: number): Promise<boolean>;
  komentar(profileId: string, contributionId: number, isi: string): Promise<{ id: number; contribution_id: number; profile_id: string; isi: string; dibuat: string }>; // melempar Error("tidak_ditemukan")
  reaksi(profileId: string, jenis: "aksi", kontenId: string, tipe: "sruput" | "cangkul"): Promise<Reaksi>; // melempar Error("tidak_ditemukan")
}

export type DepsAksi = DepsSesi & { aksi: AksiRepo };
