#!/usr/bin/env python3
"""
Uji skema Core pada Postgres lokal.

Syarat: psql dan server Postgres 15+ yang dapat dihubungi dengan peran superuser
(atur lewat PGHOST, PGPORT, PGUSER, PGPASSWORD). Skrip membuat database uji `uji_core`,
membuat peran meniru Supabase (anon, authenticated, service_role), memasang semua
migrasi berurutan, lalu memeriksa aturan keamanan dan perilaku.

Pemakaian:  python3 core/sql/tests/uji_skema.py
Kode keluar: 0 bila semua lulus, 1 bila ada yang gagal.
"""
import glob, os, subprocess, sys

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.environ.get("UJI_DB", "uji_core")
A, B, C = ("00000000-0000-0000-0000-00000000000%d" % i for i in (1, 2, 3))
hasil = []


def psql(sql, db=DB):
    p = subprocess.run(["psql", "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-d", db, "-f", "-"],
                       input=sql, text=True, capture_output=True)
    return p.returncode, (p.stdout + p.stderr).strip()


def catat(nama, lulus, info=""):
    hasil.append(lulus)
    print(("LULUS  " if lulus else "GAGAL  ") + nama + ("" if lulus else "  -> " + info[:300]))


def harus_ok(nama, sql, sama_dengan=None):
    rc, out = psql(sql)
    ok = rc == 0 and (sama_dengan is None or out.splitlines()[-1].strip() == sama_dengan)
    catat(nama, ok, out if rc else "diharapkan %r, dapat %r" % (sama_dengan, out))


def harus_gagal(nama, sql, kata=None):
    rc, out = psql(sql)
    ok = rc != 0 and (kata is None or kata.lower() in out.lower())
    catat(nama, ok, "seharusnya ditolak, tetapi: " + out)


# ---- siapkan database dan peran ----
psql("drop database if exists %s;" % DB, "postgres")
rc, out = psql("create database %s;" % DB, "postgres")
if rc:
    sys.exit("tidak dapat membuat database uji: " + out)
rc, out = psql("""
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
""")
if rc:
    sys.exit("gagal menyiapkan peran: " + out)

# ---- pasang migrasi ----
# UJI_SQL=semua memasang core/sql/semua.sql sekali jalan (dalam satu transaksi, seperti SQL Editor), bukan berkas satu per satu.
if os.environ.get("UJI_SQL") == "semua":
    rc, out = psql(open(os.path.join(AKAR, "semua.sql"), encoding="utf-8").read())
    catat("semua.sql terpasang sekali jalan", rc == 0, out)
else:
    for f in sorted(glob.glob(os.path.join(AKAR, "0*.sql"))):
        rc, out = psql(open(f, encoding="utf-8").read())
        catat("migrasi " + os.path.basename(f), rc == 0, out)
if not all(hasil):
    sys.exit("migrasi gagal; uji dihentikan")

# ---- data awal ----
harus_ok("data awal", f"""
insert into public.profiles (id, username) values ('{A}','ani'),('{B}','budi'),('{C}','citra');
insert into public.contributions (profile_id, pilar_aksi, judul_aksi, is_private) values ('{A}',3,'publik',false),('{A}',3,'rahasia',true);
""")

# ---- keamanan akses browser ----
harus_ok("semua tabel public memakai RLS",
         "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;", "0")
harus_gagal("anon tidak dapat membaca profiles", "begin; set local role anon; select * from public.profiles; rollback;", "permission denied")
harus_ok("anon dapat membaca profil_publik", "begin; set local role anon; select count(*) from public.profil_publik; rollback;", "3")
harus_ok("anon hanya melihat aksi yang tidak privat", "begin; set local role anon; select count(*) from public.contributions; rollback;", "1")
harus_gagal("anon tidak dapat menulis aksi", f"begin; set local role anon; insert into public.contributions (profile_id,pilar_aksi,judul_aksi) values ('{A}',1,'x'); rollback;", "permission denied")
harus_gagal("anon tidak dapat mengubah XP langsung", f"begin; set local role anon; update public.profil_xp set xp = 999999; rollback;", "permission denied")
harus_gagal("anon tidak dapat memberi suara ilmu langsung", f"begin; set local role anon; insert into public.ilmu_dukungan values (gen_random_uuid(), '{B}'); rollback;", "permission denied")
harus_gagal("anon tidak dapat memanggil xp_beri", f"begin; set local role anon; select public.xp_beri('{A}', 5, 'curang'); rollback;", "permission denied")
harus_gagal("authenticated tidak dapat memanggil ilmu_dukung", f"begin; set local role authenticated; select public.ilmu_dukung(gen_random_uuid(), '{B}'); rollback;", "permission denied")
harus_ok("tidak ada fungsi SECURITY DEFINER yang dapat dipanggil anon atau authenticated",
         "select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'));", "0")
harus_ok("semua fungsi SECURITY DEFINER mengunci search_path",
         "select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef and coalesce(p.proconfig::text,'') !~ 'search_path';", "0")

# ---- XP ----
harus_ok("xp_beri oleh service_role menambah XP", f"begin; set local role service_role; select public.xp_beri('{A}', 25, 'uji'); rollback;", "25")
harus_gagal("XP tidak boleh negatif", f"begin; set local role service_role; select public.xp_beri('{A}', -5, 'uji'); rollback;", "check constraint")
harus_gagal("xp_ledger tidak dapat diubah", f"select public.xp_beri('{A}', 10, 'a'); update public.xp_ledger set jumlah = 99;", "hanya-tambah")
harus_gagal("xp_ledger tidak dapat dihapus", "delete from public.xp_ledger;", "hanya-tambah")

# ---- reaksi dan hitungan ----
harus_ok("hitungan reaksi dijaga trigger, bertambah", f"""
insert into public.reaksi (jenis, konten_id, profile_id, tipe)
  select 'aksi', id::text, '{B}', 'sruput' from public.contributions where judul_aksi='publik';
select sruput_count from public.contributions where judul_aksi='publik';""", "1")
harus_ok("hitungan reaksi turun saat reaksi dihapus", """
delete from public.reaksi;
select sruput_count from public.contributions where judul_aksi='publik';""", "0")

# ---- ledger ----
harus_ok("ledger_catat mengisi saldo_sesudah", f"""
select public.ledger_catat('{A}','setor',100,'UNIT','ref-1');
select public.ledger_catat('{A}','tarik',-30,'UNIT','ref-2');
select saldo_sesudah from public.ledger where profile_id='{A}' order by id desc limit 1;""", "70")
harus_gagal("ledger menolak saldo negatif", f"select public.ledger_catat('{A}','tarik',-500,'UNIT','ref-3');", "check constraint")
harus_gagal("ledger menolak referensi ganda", f"select public.ledger_catat('{A}','setor',1,'UNIT','ref-1');", "duplicate key")
harus_gagal("ledger tidak dapat diubah", "update public.ledger set jumlah = 1;", "hanya-tambah")
harus_gagal("ledger tidak dapat dihapus", "delete from public.ledger;", "hanya-tambah")
harus_gagal("anon tidak dapat membaca ledger langsung", "begin; set local role anon; select * from public.ledger; rollback;", "permission denied")
harus_ok("anon melihat saldo lewat transparansi_saldo", "begin; set local role anon; select saldo from public.transparansi_saldo where username='ani'; rollback;", "70")
harus_ok("akun khusus dikecualikan dari transparansi", f"""
insert into public.app_settings (key, value) values ('akun_khusus', '{{"dikecualikan_dari_transparansi": ["{A}"]}}');
begin; set local role anon; select count(*) from public.transparansi_saldo; rollback;""", "0")

# ---- jangkar hash ----
harus_ok("jangkar hash sama dengan hitung ulang", """
select public.ledger_buat_jangkar();
select (select hash from public.ledger_jangkar order by id desc limit 1) = public.ledger_hash(1, (select sampai_id from public.ledger_jangkar order by id desc limit 1));""", "t")
harus_gagal("hash jangkar tidak dapat diubah", "update public.ledger_jangkar set hash = 'x';", "txid satu kali")
harus_ok("txid jangkar dapat diisi satu kali", """
select public.ledger_catat_txid((select id from public.ledger_jangkar order by id desc limit 1), 'TX123');
select txid from public.ledger_jangkar order by id desc limit 1;""", "TX123")
harus_gagal("txid jangkar tidak dapat ditimpa", "update public.ledger_jangkar set txid = 'LAIN';", "txid satu kali")
harus_gagal("jangkar tidak dapat dihapus", "delete from public.ledger_jangkar;", "tidak boleh dihapus")

# ---- Ilmu Baku ----
harus_ok("ilmu baru bertahap catatan_praktik", f"""
insert into public.ilmu (pembuat_id, judul, pilar_aksi) values ('{A}','mulsa jerami',3);
select tahap from public.ilmu where judul='mulsa jerami';""", "catatan_praktik")
harus_gagal("promosi ditolak bila ambang belum dikonfigurasi",
            f"select public.ilmu_dukung((select id from public.ilmu where judul='mulsa jerami'), '{B}');", "belum dikonfigurasi")
psql("""insert into public.app_settings (key, value) values ('kebijakan_ilmu', '{"ambang_suara_ilmu_baku": 2}');""")
harus_gagal("pembuat tidak dapat mendukung ilmunya sendiri",
            f"select public.ilmu_dukung((select id from public.ilmu where judul='mulsa jerami'), '{A}');", "pembuat")
harus_ok("dukungan pertama belum cukup", f"select public.ilmu_dukung((select id from public.ilmu where judul='mulsa jerami'), '{B}');", "catatan_praktik")
harus_ok("dukungan kedua menaikkan ke baku", f"select public.ilmu_dukung((select id from public.ilmu where judul='mulsa jerami'), '{C}');", "baku")
harus_ok("kenaikan tahap tercatat di riwayat", "select count(*) from public.ilmu_riwayat where tahap_baru='baku';", "1")
harus_gagal("ilmu baku tidak menerima dukungan lagi", f"select public.ilmu_dukung((select id from public.ilmu where judul='mulsa jerami'), '{C}');", "tidak menerima")
harus_ok("ilmu dapat digugurkan dan tercatat", f"""
select public.ilmu_gugurkan((select id from public.ilmu where judul='mulsa jerami'), '{A}', 'ada metode lebih baik');
select tahap from public.ilmu where judul='mulsa jerami';""", "arsip")
harus_gagal("riwayat ilmu tidak dapat diubah", "update public.ilmu_riwayat set alasan = 'x';", "hanya-tambah")

# ---- fungsi akun ----
harus_ok("akun_daftar membuat profil dan PIN bersama", """
select (public.akun_daftar('dewi_tani','pbkdf2','garam','hash')->>'username');""", "dewi_tani")
harus_ok("PIN tersimpan untuk profil baru", "select count(*) from public.pin_secrets ps join public.profiles p on p.id=ps.profile_id where p.username='dewi_tani';", "1")
harus_gagal("akun_daftar menolak nama ganda tanpa membedakan huruf", "select public.akun_daftar('DEWI_TANI','pbkdf2','g','h');", "duplicate key")
harus_gagal("akun_daftar menolak nama tidak valid", "select public.akun_daftar('a b','pbkdf2','g','h');", "check constraint")
harus_ok("kegagalan pendaftaran tidak meninggalkan profil setengah jadi", "select count(*) from public.profiles where lower(username) = 'a b';", "0")
harus_gagal("anon tidak dapat memanggil akun_daftar", "begin; set local role anon; select public.akun_daftar('x_anon','pbkdf2','g','h'); rollback;", "permission denied")

# ---- fungsi aksi, komentar, reaksi ----
D, E = "00000000-0000-0000-0000-0000000000d1", "00000000-0000-0000-0000-0000000000d2"
harus_ok("data pengguna untuk uji aksi", f"insert into public.profiles (id, username) values ('{D}','dina'),('{E}','eko');")
harus_ok("aksi_kirim: tanpa konfigurasi poin tidak ada XP bawaan", f"select (public.aksi_kirim('{D}', 3::smallint, 'tanam jagung', 'catatan', null, false)->>'xp_diberi');", "0")
psql("""insert into public.app_settings (key, value) values ('poin_dan_pangkat', '{"xp_per_aksi": {"3": 10}, "maks_xp_aksi_per_hari": 15}');""")
harus_ok("aksi_kirim: XP sesuai konfigurasi", f"select (public.aksi_kirim('{D}', 3::smallint, 'a1', '', null, false)->>'xp_diberi');", "10")
harus_ok("aksi_kirim: plafon harian memotong XP", f"select (public.aksi_kirim('{D}', 3::smallint, 'a2', '', null, false)->>'xp_diberi');", "5")
harus_ok("aksi_kirim: di atas plafon tidak ada XP lagi", f"select (public.aksi_kirim('{D}', 3::smallint, 'a3', '', null, false)->>'xp_diberi');", "0")
harus_ok("aksi_kirim: aksi tetap tersimpan walau XP nol", f"select count(*) from public.contributions where profile_id='{D}';", "4")
harus_ok("aksi_kirim: total XP pada ledger sama dengan yang diberikan", f"select xp from public.profil_xp where profile_id='{D}';", "15")
harus_ok("aksi_kirim: aksi privat tidak memberi XP", f"select (public.aksi_kirim('{E}', 3::smallint, 'rahasia eko', '', null, true)->>'xp_diberi');", "0")
harus_ok("aksi_kirim: pilar tanpa konfigurasi tidak memberi XP", f"select (public.aksi_kirim('{E}', 1::smallint, 'narasi', '', null, false)->>'xp_diberi');", "0")
harus_gagal("aksi_kirim menolak pilar di luar 1 sampai 5", f"select public.aksi_kirim('{D}', 9::smallint, 'x', '', null, false);", "check constraint")
harus_gagal("aksi_kirim menolak pengguna yang tidak ada", "select public.aksi_kirim(gen_random_uuid(), 3::smallint, 'x', '', null, false);", "foreign key")

harus_ok("komentar pada aksi publik berhasil", f"select (public.komentar_tambah('{E}', (select id from public.contributions where judul_aksi='a1'), 'bagus')->>'isi');", "bagus")
harus_ok("komentar orang lain memberi notifikasi ke pemilik", f"select count(*) from public.notifications where profile_id='{D}' and pengirim_id='{E}' and tipe='komentar';", "1")
harus_ok("komentar sendiri tidak memberi notifikasi", f"select public.komentar_tambah('{D}', (select id from public.contributions where judul_aksi='a1'), 'catatan saya') is not null; select count(*) from public.notifications where profile_id='{D}';", "1")
harus_gagal("komentar pada aksi privat orang lain ditolak", f"select public.komentar_tambah('{D}', (select id from public.contributions where judul_aksi='rahasia eko'), 'intip');", "tidak ditemukan")
harus_gagal("komentar pada aksi yang tidak ada ditolak", f"select public.komentar_tambah('{D}', 999999, 'x');", "tidak ditemukan")

harus_ok("reaksi baru dibuat dan menaikkan hitungan", f"select public.reaksi_set('{E}', 'aksi', (select id::text from public.contributions where judul_aksi='a1'), 'sruput'); select sruput_count from public.contributions where judul_aksi='a1';", "1")
harus_ok("reaksi bertipe lain menggantikan dan hitungan ikut berpindah", f"select public.reaksi_set('{E}', 'aksi', (select id::text from public.contributions where judul_aksi='a1'), 'cangkul'); select sruput_count || '/' || cangkul_count from public.contributions where judul_aksi='a1';", "0/1")
harus_ok("reaksi yang sama menghapus", f"select public.reaksi_set('{E}', 'aksi', (select id::text from public.contributions where judul_aksi='a1'), 'cangkul'); select cangkul_count from public.contributions where judul_aksi='a1';", "0")
harus_gagal("reaksi pada aksi privat orang lain ditolak", f"select public.reaksi_set('{D}', 'aksi', (select id::text from public.contributions where judul_aksi='rahasia eko'), 'sruput');", "tidak ditemukan")

harus_ok("aksi_hapus oleh bukan pemilik ditolak", f"select public.aksi_hapus('{E}', (select id from public.contributions where judul_aksi='a2'));", "f")
harus_ok("aksi_hapus oleh pemilik berhasil", f"select public.aksi_hapus('{D}', (select id from public.contributions where judul_aksi='a2'));", "t")
harus_ok("aksi_hapus membersihkan reaksi aksi itu", f"select public.reaksi_set('{E}', 'aksi', (select id::text from public.contributions where judul_aksi='a3'), 'sruput'); select public.aksi_hapus('{D}', (select id from public.contributions where judul_aksi='a3')); select count(*) from public.reaksi where jenis='aksi' and konten_id not in (select id::text from public.contributions);", "0")
harus_ok("aksi_hapus oleh admin berhasil", f"update public.profiles set role='admin' where id='{E}'; select public.aksi_hapus('{E}', (select id from public.contributions where judul_aksi='tanam jagung'));", "t")
harus_ok("XP tidak ditarik saat aksi dihapus (ledger hanya-tambah)", f"select xp from public.profil_xp where profile_id='{D}';", "15")
for nama, panggil in (("aksi_kirim", f"public.aksi_kirim('{D}', 3::smallint, 'x', '', null, false)"), ("aksi_hapus", "public.aksi_hapus(gen_random_uuid(), 1)"),
                      ("komentar_tambah", f"public.komentar_tambah('{D}', 1, 'x')"), ("reaksi_set", f"public.reaksi_set('{D}', 'aksi', '1', 'sruput')")):
    harus_gagal(f"anon tidak dapat memanggil {nama}", f"begin; set local role anon; select {panggil}; rollback;", "permission denied")

# ---- acuan kode Supabase terhadap skema ----
import re
FUNGSI = os.path.join(os.path.dirname(AKAR), "functions")


def kolom_tabel(tabel):
    rc, out = psql(f"select column_name from information_schema.columns where table_schema='public' and table_name='{tabel}';")
    return set(out.split()) if rc == 0 else set()


def parameter_fungsi(nama):
    rc, out = psql(f"select array_to_string(proargnames, ' ') from pg_proc where pronamespace='public'::regnamespace and proname='{nama}';")
    return set(out.split()) if rc == 0 and out else None


def periksa_acuan(berkas):
    src = open(berkas, encoding="utf-8").read()
    konst = dict(re.findall(r'const (\w+) = "([^"]+)";', src))
    masalah, n = [], 0
    for m in re.finditer(r'db\s*\.from\("(\w+)"\)([\s\S]*?);', src):
        tabel, rantai = m.group(1), m.group(2)
        kolom = kolom_tabel(tabel)
        n += 1
        if not kolom:
            masalah.append(f"tabel {tabel} tidak ada")
            continue
        pakai = set()
        for s in re.findall(r'\.select\(([^)]*)\)', rantai):
            teks = konst.get(s.strip(), s.strip().strip('"'))
            pakai |= {c.strip() for c in teks.split(",") if c.strip() and c.strip() != "*"}
        pakai |= set(re.findall(r'\.(?:eq|ilike|neq|lt|gt)\("(\w+)"', rantai))
        for lit in re.findall(r'\.(?:upsert|insert)\(\{([\s\S]*?)\}\)', rantai):
            pakai |= set(re.findall(r'(?:^|[{,])\s*(\w+)\s*(?::|,|$)', lit.replace("\n", " "), re.M)) - {"...kontak"}
        for lit in re.findall(r'\.update\(\{([\s\S]*?)\}\)', rantai):
            pakai |= set(re.findall(r'(?:^|[{,])\s*(\w+)\s*(?::|,|$)', lit.replace("\n", " "), re.M))
        hilang = pakai - kolom
        if hilang:
            masalah.append(f"{tabel}: kolom tidak ada {sorted(hilang)}")
    for m in re.finditer(r'db\.rpc\("(\w+)"(?:,\s*\{([^}]*)\})?', src):
        n += 1
        param = parameter_fungsi(m.group(1))
        if param is None:
            masalah.append(f"fungsi {m.group(1)} tidak ada")
            continue
        kunci = set(re.findall(r'(\w+)\s*:', m.group(2) or ""))
        if kunci - param:
            masalah.append(f"{m.group(1)}: parameter tidak ada {sorted(kunci - param)}")
        if param - kunci:
            masalah.append(f"{m.group(1)}: parameter tidak diisi {sorted(param - kunci)}")
    return n, masalah


for nama in ("vault", "aksi"):
    n, masalah = periksa_acuan(f"{FUNGSI}/{nama}/repo_supabase.ts")
    catat(f"acuan repo_supabase {nama}: {n} pernyataan cocok dengan skema", n > 0 and not masalah, "; ".join(masalah))

# ---- pembantu ----
harus_ok("pastikan_rls tidak menemukan tabel tanpa RLS", "select public.pastikan_rls();", "0")
harus_ok("pastikan_rls menyalakan RLS tabel baru", "create table public.modul_baru(id int); select public.pastikan_rls();", "1")

print("\n%d lulus, %d gagal" % (sum(hasil), len(hasil) - sum(hasil)))
sys.exit(0 if all(hasil) else 1)
