// Kebijakan keamanan dibaca dari app_settings (kunci "keamanan"). Tidak ada angka bawaan di kode:
// bila belum dikonfigurasi atau tidak valid, vault menolak bekerja (gagal tertutup).

export type Kebijakan = {
  maks_salah_pin: number;
  kunci_menit: number;
  sesi_hari: number;
  kode_reset_menit: number;
  kode_reset_maks_salah: number;
  pendaftaran_terbuka: boolean;
};

const ANGKA: (keyof Kebijakan)[] = ["maks_salah_pin", "kunci_menit", "sesi_hari", "kode_reset_menit", "kode_reset_maks_salah"];

// Mengembalikan kebijakan, atau nama bidang yang bermasalah.
export function uraiKebijakan(v: unknown): { ok: true; kebijakan: Kebijakan } | { ok: false; bidang: string } {
  if (!v || typeof v !== "object" || Array.isArray(v)) return { ok: false, bidang: "keamanan" };
  const o = v as Record<string, unknown>;
  for (const k of ANGKA) {
    const x = o[k];
    if (typeof x !== "number" || !Number.isInteger(x) || x < 1 || x > 100000) return { ok: false, bidang: k };
  }
  if (typeof o.pendaftaran_terbuka !== "boolean") return { ok: false, bidang: "pendaftaran_terbuka" };
  return { ok: true, kebijakan: o as unknown as Kebijakan };
}
