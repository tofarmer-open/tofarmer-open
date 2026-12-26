// Antarmuka penyimpanan yang dibutuhkan logika vault. Dua implementasi:
// repo_supabase.ts (produksi) dan tests/repo_memori.ts (uji).
import type { CatatanPin } from "./lib.ts";

export type Peran = "anggota" | "pengurus" | "admin";

export type Profil = {
  id: string;
  username: string;
  role: Peran;
  bio: string;
  avatar_url: string | null;
  dibuat: string;
};

export type BarisPin = {
  profile_id: string;
  algo: string;
  salt: string | null;
  pin_hash: string;
  fails: number;
  locked_until: string | null;
};

export type BarisKode = { profile_id: string; kode_hash: string; kedaluwarsa_pada: string; fails: number };

export interface Repo {
  ambilPengaturan(key: string): Promise<unknown | null>;
  simpanPengaturan(key: string, value: unknown, oleh: string): Promise<void>;
  cariProfilByUsername(username: string): Promise<Profil | null>; // tanpa membedakan huruf besar kecil
  ambilProfil(id: string): Promise<Profil | null>;
  daftarkan(username: string, rec: CatatanPin): Promise<Profil>; // atomik; melempar Error("username_dipakai")
  ubahProfil(id: string, ubah: { bio?: string; avatar_url?: string | null }): Promise<Profil>;
  simpanKontak(id: string, kontak: { email?: string | null; no_hp?: string | null }): Promise<void>;
  ambilPin(id: string): Promise<BarisPin | null>;
  simpanPin(id: string, rec: CatatanPin): Promise<void>; // juga mengosongkan fails dan locked_until
  setGagalPin(id: string, fails: number, lockedUntil: string | null): Promise<void>;
  ambilKodeReset(id: string): Promise<BarisKode | null>;
  simpanKodeReset(row: BarisKode & { dibuat_oleh: string }): Promise<void>;
  setGagalKodeReset(id: string, fails: number): Promise<void>;
  hapusKodeReset(id: string): Promise<void>;
  catatAkses(id: string | null, aksi: string, ok: boolean): Promise<void>;
}

export type Deps = {
  repo: Repo;
  pepper: string; // rahasia server (PIN dan kode reset)
  sesiKunci: string; // rahasia server (tanda tangan token)
  now: () => number; // milidetik
};

// Yang dibutuhkan fungsi modul untuk membuktikan sesi: kunci tanda tangan dan dua pembacaan.
export type DepsSesi = {
  repo: Pick<Repo, "ambilPin" | "ambilProfil">;
  sesiKunci: string;
  now: () => number;
};
