// Repositori tiruan di memori untuk uji logika vault.
import type { CatatanPin } from "../lib.ts";
import type { BarisKode, BarisPin, Profil, Repo } from "../repo.ts";

export function buatRepoMemori(awal: { pengaturan?: Record<string, unknown> } = {}) {
  const pengaturan = new Map<string, unknown>(Object.entries(awal.pengaturan ?? {}));
  const profil = new Map<string, Profil>();
  const pin = new Map<string, BarisPin>();
  const kode = new Map<string, BarisKode>();
  const kontak = new Map<string, { email?: string | null; no_hp?: string | null }>();
  const akses: { id: string | null; aksi: string; ok: boolean }[] = [];
  let n = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

  const repo: Repo = {
    async ambilPengaturan(key) { return pengaturan.has(key) ? pengaturan.get(key)! : null; },
    async simpanPengaturan(key, value) { pengaturan.set(key, value); },
    async cariProfilByUsername(u) {
      for (const p of profil.values()) if (p.username.toLowerCase() === u.toLowerCase()) return { ...p };
      return null;
    },
    async ambilProfil(id) { const p = profil.get(id); return p ? { ...p } : null; },
    async daftarkan(username, rec: CatatanPin) {
      for (const p of profil.values()) if (p.username.toLowerCase() === username.toLowerCase()) throw new Error("username_dipakai");
      const p: Profil = { id: uuid(), username, role: "anggota", bio: "", avatar_url: null, dibuat: new Date(0).toISOString() };
      profil.set(p.id, p);
      pin.set(p.id, { profile_id: p.id, ...rec, fails: 0, locked_until: null });
      return { ...p };
    },
    async ubahProfil(id, ubah) { const p = profil.get(id)!; Object.assign(p, ubah); return { ...p }; },
    async simpanKontak(id, k) { kontak.set(id, { ...(kontak.get(id) ?? {}), ...k }); },
    async ambilPin(id) { const r = pin.get(id); return r ? { ...r } : null; },
    async simpanPin(id, rec) { pin.set(id, { profile_id: id, ...rec, fails: 0, locked_until: null }); },
    async setGagalPin(id, fails, lockedUntil) { const r = pin.get(id)!; r.fails = fails; r.locked_until = lockedUntil; },
    async ambilKodeReset(id) { const r = kode.get(id); return r ? { ...r } : null; },
    async simpanKodeReset(row) { kode.set(row.profile_id, { profile_id: row.profile_id, kode_hash: row.kode_hash, kedaluwarsa_pada: row.kedaluwarsa_pada, fails: row.fails }); },
    async setGagalKodeReset(id, fails) { kode.get(id)!.fails = fails; },
    async hapusKodeReset(id) { kode.delete(id); },
    async catatAkses(id, aksi, ok) { akses.push({ id, aksi, ok }); },
  };
  return { repo, pengaturan, profil, pin, kode, kontak, akses };
}
