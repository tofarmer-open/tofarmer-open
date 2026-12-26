#!/usr/bin/env python3
"""
Pemindai rahasia untuk repo ToFarmer Open.

Memeriksa berkas teks di folder yang diberikan (bawaan: folder kerja) untuk menemukan
rahasia yang tertanam di kode. TIDAK PERNAH mencetak nilai rahasia, hanya berkas, baris, dan jenisnya.

Pemakaian:   python3 tools/cek_rahasia.py [folder]
Kode keluar: 0 = bersih, 1 = ada temuan tingkat TINGGI.
"""
import base64, json, os, re, sys

ABAIKAN_DIR = {".git", "node_modules", ".venv", "__pycache__", "dist", "build"}
EKSTENSI = {".ts", ".js", ".mjs", ".cjs", ".jsx", ".tsx", ".py", ".html", ".json", ".sql",
            ".md", ".toml", ".yml", ".yaml", ".env", ".txt", ".sh", ".css", ".rs"}
BATAS_UKURAN = 3_000_000

RE_JWT = re.compile(r"eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}")
RE_FRASA = re.compile(r"[\"'`]([a-z]+(?: [a-z]+){23,})[\"'`]")
RE_PEM = re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")
RE_POLA = [
    ("AKIA[0-9A-Z]{16}", "kunci akses AWS"),
    (r"AIza[0-9A-Za-z_\-]{35}", "kunci API Google"),
    (r"sk-[A-Za-z0-9]{24,}", "kunci API bergaya sk-"),
    (r"ghp_[A-Za-z0-9]{36}", "token GitHub"),
]
RE_ENV = re.compile(r"Deno\.env\.get\(\s*[\"']([^\"']*)[\"']\s*\)")
RE_NAMA_ENV = re.compile(r"^[A-Z][A-Z0-9_]{1,63}$")


def peran_jwt(token):
    try:
        p = token.split(".")[1]
        p += "=" * (-len(p) % 4)
        return json.loads(base64.urlsafe_b64decode(p)).get("role")
    except Exception:
        return None


def pindai_berkas(path):
    temuan = []
    try:
        with open(path, encoding="utf-8", errors="ignore") as f:
            for no, baris in enumerate(f, 1):
                for m in RE_JWT.finditer(baris):
                    peran = peran_jwt(m.group(0))
                    if peran == "service_role":
                        temuan.append((path, no, "TINGGI", "JWT dengan peran service_role (membuka seluruh database)"))
                    elif peran == "anon":
                        pass  # kunci anon memang publik
                    else:
                        temuan.append((path, no, "SEDANG", "JWT dengan peran tidak dikenal"))
                if RE_FRASA.search(baris):
                    temuan.append((path, no, "TINGGI", "string 24+ kata huruf kecil (mirip frasa pemulihan dompet)"))
                if RE_PEM.search(baris):
                    temuan.append((path, no, "TINGGI", "kunci privat PEM"))
                for pola, nama in RE_POLA:
                    if re.search(pola, baris):
                        temuan.append((path, no, "TINGGI", nama))
                for m in RE_ENV.finditer(baris):
                    if not RE_NAMA_ENV.match(m.group(1)):
                        temuan.append((path, no, "TINGGI",
                                       "Deno.env.get berisi nilai yang bukan nama variabel (kemungkinan rahasia ditempel di sini)"))
    except OSError:
        pass
    return temuan


def main():
    akar = sys.argv[1] if len(sys.argv) > 1 else "."
    semua = []
    for dasar, dirs, files in os.walk(akar):
        dirs[:] = [d for d in dirs if d not in ABAIKAN_DIR]
        for nama in files:
            path = os.path.join(dasar, nama)
            if os.path.splitext(nama)[1].lower() not in EKSTENSI and nama != ".env":
                continue
            try:
                if os.path.getsize(path) > BATAS_UKURAN:
                    continue
            except OSError:
                continue
            semua += pindai_berkas(path)
    tinggi = [t for t in semua if t[2] == "TINGGI"]
    for path, no, tingkat, ket in sorted(semua):
        print(f"[{tingkat}] {path}:{no}  {ket}")
    print(f"\nRingkasan: {len(tinggi)} temuan TINGGI, {len(semua) - len(tinggi)} lainnya.")
    if tinggi:
        print("Rahasia tidak boleh ada di kode. Pindahkan ke Supabase Secrets, putar nilainya, lalu hapus dari riwayat.")
        sys.exit(1)
    print("Bersih.")


if __name__ == "__main__":
    main()
