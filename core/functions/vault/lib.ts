// Kripto murni untuk fungsi vault. Hanya Web Crypto, jadi berjalan di Deno (Edge Function) dan Node (uji).
// Tidak ada akses jaringan, database, atau variabel lingkungan di berkas ini.

export const PBKDF2_ITER = 120000; // parameter teknis, bukan kebijakan komunitas
export const PANJANG_PIN = 6;

const enc = new TextEncoder();

export function toHex(buf: ArrayBuffer | Uint8Array): string {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, "0");
  return s;
}

export function toB64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}

export function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const b = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}

// Perbandingan waktu-tetap untuk teks. Panjang berbeda langsung salah.
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function acak(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

export function pinValid(pin: unknown): pin is string {
  return typeof pin === "string" && new RegExp("^\\d{" + PANJANG_PIN + "}$").test(pin);
}

// ---- PIN: PBKDF2-SHA256 + garam acak + pepper rahasia server ----
export type CatatanPin = { algo: "pbkdf2"; salt: string; pin_hash: string };

async function pbkdf2Hex(pin: string, saltB64: string, pepper: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(pin + pepper), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromB64(saltB64), iterations: PBKDF2_ITER },
    key,
    256,
  );
  return toHex(bits);
}

export async function buatCatatanPin(pin: string, pepper: string): Promise<CatatanPin> {
  const salt = toB64(acak(16));
  return { algo: "pbkdf2", salt, pin_hash: await pbkdf2Hex(pin, salt, pepper) };
}

export async function periksaPin(pin: string, rec: { algo: string; salt: string | null; pin_hash: string }, pepper: string): Promise<boolean> {
  if (rec.algo !== "pbkdf2" || !rec.salt) return false;
  return timingSafeEqual(await pbkdf2Hex(pin, rec.salt, pepper), rec.pin_hash);
}

// ---- HMAC dan token sesi ----
export async function hmacHex(kunci: string, pesan: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(kunci), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", k, enc.encode(pesan)));
}

// Token "v1.<kedaluwarsa>.<hmac>". Tanda tangan mencakup id profil dan garam PIN, sehingga:
//  - tidak dapat dipalsukan tanpa kunci server,
//  - tidak berlaku untuk profil lain,
//  - otomatis gugur saat PIN diganti atau direset (garam berubah).
export async function buatToken(profileId: string, saltPin: string, kunci: string, nowMs: number, hari: number): Promise<{ token: string; exp: number }> {
  const exp = Math.floor(nowMs / 1000) + hari * 86400;
  const sig = await hmacHex(kunci, `${profileId}.${exp}.${saltPin}`);
  return { token: `v1.${exp}.${sig}`, exp };
}

export async function periksaToken(token: unknown, profileId: string, saltPin: string | null, kunci: string, nowMs: number): Promise<boolean> {
  if (typeof token !== "string" || token.length > 200 || !saltPin) return false;
  const bagian = token.split(".");
  if (bagian.length !== 3 || bagian[0] !== "v1" || !/^\d{1,12}$/.test(bagian[1]) || !/^[0-9a-f]{64}$/.test(bagian[2])) return false;
  const exp = Number(bagian[1]);
  if (exp * 1000 <= nowMs) return false;
  return timingSafeEqual(await hmacHex(kunci, `${profileId}.${exp}.${saltPin}`), bagian[2]);
}

// ---- kode reset PIN: 8 digit, sekali pakai, disimpan sebagai HMAC ----
export function kodeAcak8(): string {
  let s = "";
  while (s.length < 8) {
    const b = acak(1)[0];
    if (b < 250) s += String(b % 10); // tolak 250..255 agar sebaran angka merata
  }
  return s;
}

export function hashKodeReset(profileId: string, kode: string, pepper: string): Promise<string> {
  return hmacHex(pepper, `resetpin.${profileId}.${kode}`);
}
