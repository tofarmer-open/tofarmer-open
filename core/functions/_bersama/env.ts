// Memilih kunci server dari lingkungan Edge Function. Murni terhadap fungsi pembaca, jadi dapat diuji di Node.
// Proyek baru Supabase menyuntikkan SUPABASE_SECRET_KEYS (JSON, bidang "default") berisi kunci sb_secret_...;
// SUPABASE_SERVICE_ROLE_KEY adalah kunci lama (JWT) yang sedang dihentikan.
export function ambilKunciServer(baca: (nama: string) => string | undefined): string | null {
  const baru = baca("SUPABASE_SECRET_KEYS");
  if (baru) {
    try {
      const peta = JSON.parse(baru) as Record<string, unknown>;
      const k = typeof peta.default === "string" ? peta.default : Object.values(peta).find((v): v is string => typeof v === "string");
      if (k) return k;
    } catch {
      // format tak terduga: coba kunci lama
    }
  }
  return baca("SUPABASE_SERVICE_ROLE_KEY") || null;
}
