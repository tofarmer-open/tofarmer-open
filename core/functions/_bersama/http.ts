// Pembantu HTTP bersama untuk Edge Function Core. Hanya Web API (Request, Response), jadi dapat diuji di Node.

export const MAKS_BADAN = 16 * 1024;

export function daftarAsal(nilai: string | undefined): string[] {
  return (nilai ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

export function kepala(req: Request, asalDiizinkan: string[]): Record<string, string> {
  const asal = req.headers.get("origin") ?? "";
  const h: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  };
  if (asal && asalDiizinkan.includes(asal)) h["Access-Control-Allow-Origin"] = asal;
  return h;
}

export function jawab(req: Request, asalDiizinkan: string[], status: number, isi: unknown): Response {
  return new Response(JSON.stringify(isi), {
    status,
    headers: { ...kepala(req, asalDiizinkan), "content-type": "application/json", "cache-control": "no-store" },
  });
}

// Membaca badan JSON berupa objek. Mengembalikan objek atau Response galat yang siap dikirim.
export async function bacaBadan(req: Request, asalDiizinkan: string[]): Promise<{ badan: Record<string, unknown> } | { galat: Response }> {
  const teks = await req.text();
  if (teks.length > MAKS_BADAN) return { galat: jawab(req, asalDiizinkan, 413, { ok: false, error: "permintaan_terlalu_besar" }) };
  let masuk: unknown;
  try {
    masuk = JSON.parse(teks);
  } catch {
    return { galat: jawab(req, asalDiizinkan, 400, { ok: false, error: "permintaan_tidak_valid" }) };
  }
  if (!masuk || typeof masuk !== "object" || Array.isArray(masuk)) {
    return { galat: jawab(req, asalDiizinkan, 400, { ok: false, error: "permintaan_tidak_valid" }) };
  }
  return { badan: masuk as Record<string, unknown> };
}

// Peta galat ke status HTTP bersama; galat lain berstatus 400.
export const STATUS_GALAT: Record<string, number> = {
  sesi_tidak_valid: 401,
  izin_ditolak: 403,
  tidak_ditemukan: 404,
  terkunci: 429,
  keamanan_belum_dikonfigurasi: 503,
};

export function statusDari(res: { ok: boolean; error?: string }): number {
  return res.ok ? 200 : (STATUS_GALAT[res.error ?? ""] ?? 400);
}
