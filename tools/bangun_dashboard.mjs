// Membuat berkas yang bisa ditempel langsung di Dashboard Supabase (tanpa terminal):
//   dashboard/vault/index.ts  dan  dashboard/aksi/index.ts  (satu berkas per fungsi, semua impor lokal digabung)
//   core/sql/semua.sql                                      (migrasi 0001-0005 dan 0007-0009 digabung; 0006 opsional dilewati)
// Jalankan:  cd tools && npm install && npm run bangun
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";

const AKAR = path.resolve(import.meta.dirname, "..");
const SQL_DIR = path.join(AKAR, "core/sql");

export const SPANDUK = (nama) =>
  `// DIHASILKAN OTOMATIS dari core/functions/${nama}/ oleh tools/bangun_dashboard.mjs. Jangan disunting di sini.\n` +
  `// Tempel seluruh isi berkas ini ke editor Edge Function di Dashboard Supabase (satu berkas).\n`;

export async function bundelFungsi(nama, plugins = []) {
  const r = await build({
    entryPoints: [path.join(AKAR, "core/functions", nama, "index.ts")],
    bundle: true, format: "esm", platform: "neutral", target: "es2022",
    external: ["npm:*"], write: false, charset: "utf8", legalComments: "none", logLevel: "silent",
    banner: { js: SPANDUK(nama) }, plugins,
  });
  return r.outputFiles[0].text;
}

export function sqlGabungan() {
  const berkas = fs.readdirSync(SQL_DIR).filter((f) => /^\d{4}_.*\.sql$/.test(f) && !f.startsWith("0006_")).sort();
  let isi = "-- DIHASILKAN OTOMATIS dari core/sql/0001..0009 (tanpa 0006 opsional) oleh tools/bangun_dashboard.mjs. Jangan disunting di sini.\n" +
    "-- Tempel seluruhnya di SQL Editor Supabase dan jalankan sekali pada proyek KOSONG.\n" +
    "-- 0006 (titipan frasa dompet) sengaja tidak termasuk: pasang hanya bila komunitas memilih mengelola kunci anggota.\n";
  for (const f of berkas) isi += `\n-- ===== ${f} =====\n` + fs.readFileSync(path.join(SQL_DIR, f), "utf8").trimEnd() + "\n";
  return isi;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const nama of ["vault", "aksi"]) {
    fs.mkdirSync(path.join(AKAR, "dashboard", nama), { recursive: true });
    const teks = await bundelFungsi(nama);
    fs.writeFileSync(path.join(AKAR, "dashboard", nama, "index.ts"), teks);
    console.log(`dashboard/${nama}/index.ts  ${teks.split("\n").length} baris`);
  }
  fs.writeFileSync(path.join(SQL_DIR, "semua.sql"), sqlGabungan());
  console.log("core/sql/semua.sql");
}
