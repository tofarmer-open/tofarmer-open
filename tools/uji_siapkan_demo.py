#!/usr/bin/env python3
"""Uji skrip siapkan_demo: salinan benar, config valid, kunci terlarang ditolak, tidak ada berkas pengembangan atau rahasia."""
import base64, json, os, re, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import siapkan_demo as s

gagal = []
def cek(nama, kondisi, info=""):
    print(("LULUS  " if kondisi else "GAGAL  ") + nama + ("" if kondisi else "  -> " + info))
    if not kondisi: gagal.append(nama)

def jwt(peran):
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
    return f"{b({'alg':'HS256'})}.{b({'role': peran, 'ref': 'x'})}.{'a'*20}"

def tolak(nama, **kw):
    with tempfile.TemporaryDirectory() as d:
        try:
            s.siapkan(d, kw.get("url", "https://abc.supabase.co"), kw["kunci"])
            cek(nama, False, "seharusnya ditolak")
        except ValueError as e:
            cek(nama, True)

with tempfile.TemporaryDirectory() as d:
    s.siapkan(d, "https://abc.supabase.co/", "sb_publishable_uji123", 'Kebun "Uji"', "gelap")
    berkas = sorted(os.path.relpath(os.path.join(a, f), d) for a, _, fs in os.walk(d) for f in fs)
    cek("berkas halaman tersalin", all(x in berkas for x in ["index.html", "masuk.html", "kirim.html", "css/tema.css", "js/klien.js", "js/tampilan.js", "js/halaman-beranda.js", "js/halaman-masuk.js", "js/halaman-kirim.js", "js/halaman-umum.js", "config.js", ".nojekyll", "README.md"]), str(berkas))
    cek("tidak ada berkas pengembangan", not any(re.search(r"tests|node_modules|package|config\.example|\.gitignore", x) for x in berkas), str(berkas))
    cfg = open(os.path.join(d, "config.js"), encoding="utf-8").read()
    cek("config.js memuat alamat tanpa garis miring akhir", '"https://abc.supabase.co"' in cfg)
    cek("nama dengan tanda kutip diloloskan dengan benar", json.dumps('Kebun "Uji"') in cfg)
    node = subprocess.run(["node", "-e", f"import('file://{d}/config.js').then(m=>console.log(JSON.stringify(m.default)))"], capture_output=True, text=True)
    cek("config.js valid sebagai modul JavaScript", node.returncode == 0 and json.loads(node.stdout)["tema"] == "gelap", node.stderr[:200])
    pindai = subprocess.run([sys.executable, os.path.join(s.AKAR, "tools/cek_rahasia.py"), d], capture_output=True, text=True)
    cek("pemindai rahasia bersih pada folder demo", pindai.returncode == 0, pindai.stdout[-200:])
    for h in ("index.html", "index-utama.html", "profile.html", "masuk.html", "kirim.html"):
        t = open(os.path.join(d, h), encoding="utf-8").read()
        for ref in re.findall(r'(?:href|src)="([^"#:]+)"', t):
            if ref.startswith("http"): continue
            ref = ref.split("?")[0]
            cek(f"{h}: rujukan {ref} ada di folder demo", os.path.exists(os.path.join(d, ref)))

tolak("kunci secret ditolak", kunci="sb_secret_abcdef")
tolak("JWT service_role ditolak", kunci=jwt("service_role"))
tolak("JWT peran lain ditolak", kunci=jwt("authenticated"))
tolak("kunci kosong ditolak", kunci="")
tolak("bentuk kunci tak dikenal ditolak", kunci="abc123")
tolak("alamat http ditolak", kunci="sb_publishable_x", url="http://abc.supabase.co")
tolak("alamat dengan jalur ditolak", kunci="sb_publishable_x", url="https://abc.supabase.co/rest/v1")
with tempfile.TemporaryDirectory() as d:
    s.siapkan(d, "https://abc.supabase.co", jwt("anon")); cek("kunci anon JWT diterima", True)

print(f"\n{'semua lulus' if not gagal else str(len(gagal)) + ' gagal'}")
sys.exit(1 if gagal else 0)
