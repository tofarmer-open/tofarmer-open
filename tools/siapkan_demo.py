#!/usr/bin/env python3
"""
Menyiapkan folder demo untuk GitHub Pages dari web/.

Paket gratis GitHub untuk organisasi hanya menyediakan Pages pada repo PUBLIK. Karena repo utama private,
demo dipublikasikan dari repo terpisah yang hanya berisi berkas halaman web. Skrip ini menyalin halaman,
menulis config.js dengan nilai PUBLIK (alamat proyek dan kunci publishable atau anon), dan menolak kunci yang
tidak boleh dipublikasikan (kunci secret, service_role).

Pemakaian:
  python3 tools/siapkan_demo.py --url https://REF.supabase.co --kunci sb_publishable_... --nama "Nama Komunitas"
          [--keluar ../tofarmer-open-demo] [--tema otomatis|terang|gelap]
"""
import argparse, base64, json, os, re, shutil, sys

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DISALIN = ["index.html", "index-utama.html", "masuk.html", "kirim.html", "css", "js", "aset", "html", "tube.html", "profile.html", "desa-tof-isoteri.html"]


def peran_jwt(token):
    try:
        p = token.split(".")[1]
        p += "=" * (-len(p) % 4)
        return json.loads(base64.urlsafe_b64decode(p)).get("role")
    except Exception:
        return None


def periksa_url(u):
    u = (u or "").strip().rstrip("/")
    if not re.fullmatch(r"https://[A-Za-z0-9.-]+", u):
        raise ValueError("--url harus alamat https tanpa jalur, misalnya https://abcdefgh.supabase.co")
    return u


def periksa_kunci(k):
    k = (k or "").strip()
    if not k:
        raise ValueError("--kunci kosong")
    if k.startswith("sb_secret_"):
        raise ValueError("itu kunci SECRET. Jangan dipublikasikan. Pakai kunci publishable (sb_publishable_...) atau kunci anon.")
    if k.startswith("eyJ"):
        peran = peran_jwt(k)
        if peran == "service_role":
            raise ValueError("itu kunci service_role. Jangan dipublikasikan. Pakai kunci publishable atau anon.")
        if peran != "anon":
            raise ValueError("kunci JWT ini bukan peran anon; pakai kunci publishable atau anon.")
        return k
    if k.startswith("sb_publishable_"):
        return k
    raise ValueError("bentuk kunci tidak dikenal; harus berawalan sb_publishable_ atau kunci anon (JWT).")


def siapkan(keluar, url, kunci, nama="", tema="otomatis"):
    url, kunci = periksa_url(url), periksa_kunci(kunci)
    if tema not in ("otomatis", "terang", "gelap"):
        raise ValueError("--tema harus otomatis, terang, atau gelap")
    os.makedirs(keluar, exist_ok=True)
    for item in DISALIN:
        sumber, tujuan = os.path.join(AKAR, "web", item), os.path.join(keluar, item)
        if os.path.isdir(sumber):
            shutil.rmtree(tujuan, ignore_errors=True)
            shutil.copytree(sumber, tujuan)
        else:
            shutil.copy2(sumber, tujuan)
    config = (
        "// Nilai PUBLIK (alamat proyek dan kunci publishable). Jangan pernah menaruh kunci secret di sini.\n"
        "export default {\n"
        f"  supabaseUrl: {json.dumps(url)},\n"
        f"  anonKey: {json.dumps(kunci)},\n"
        '  fungsi: { vault: "vault", aksi: "aksi" },\n'
        f"  namaKomunitas: {json.dumps(nama.strip())},\n"
        f"  tema: {json.dumps(tema)},\n"
        "};\n"
    )
    open(os.path.join(keluar, "config.js"), "w", encoding="utf-8").write(config)
    open(os.path.join(keluar, ".nojekyll"), "w").close()
    open(os.path.join(keluar, "README.md"), "w", encoding="utf-8").write(
        "# Demo\n\nHalaman percobaan untuk proyek ToFarmer Open. Berisi hanya berkas halaman web statis. "
        "Bukan sistem produksi; data bisa dihapus sewaktu-waktu. Kode ini belum berlisensi (semua hak dilindungi) sampai lisensi diputuskan.\n"
    )
    return url


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--url", required=True)
    a.add_argument("--kunci", required=True)
    a.add_argument("--nama", default="")
    a.add_argument("--tema", default="otomatis")
    a.add_argument("--keluar", default=os.path.join(os.path.dirname(AKAR), "tofarmer-open-demo"))
    args = a.parse_args()
    try:
        siapkan(args.keluar, args.url, args.kunci, args.nama, args.tema)
    except ValueError as e:
        sys.exit("GAGAL: " + str(e))
    print("Folder demo siap:", os.path.abspath(args.keluar))
    print("Berikutnya: lihat docs/DEMO_GITHUB_PAGES.md (buat repo publik, push, aktifkan Pages).")


if __name__ == "__main__":
    main()
