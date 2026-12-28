// Isian dan pola kalimat per bidang, disalin dari versi live.
export const ISIAN = {
            ladang: [{ id: 'objek', label: 'Judul?'}, { id: 'metode', label: 'Caranya gimana?' }, { id: 'kondisi', label: 'Situasi tempat kerjanya?' }],
            alat: [{ id: 'fungsi', label: 'Judul?' }, { id: 'material', label: 'Bahannya dari apa?' }, { id: 'mekanisme', label: 'Cara pakainya gimana?' }],
            jualan: [{ id: 'produk', label: 'Judul?' }, { id: 'lokasi', label: 'Mau dijual di mana?' }, { id: 'metrik', label: 'Targetnya pengen gimana?' }, { id: 'modal', label: 'Berapa modalnya?' }],
            konten: [{ id: 'platform', label: 'Judul?' }, { id: 'topik', label: 'Bahasan utamanya apa?' }, { id: 'audiens', label: 'Buat siapa kontennya?' }],
            keuangan: [{ id: 'aset', label: 'Judul?'}, { id: 'strategi', label: 'Strategi kelolanya gimana?' }, { id: 'risiko', label: 'Batasan risikonya?' }],
            digital: [{ id: 'teknologi', label: 'Judul?' }, { id: 'kasus', label: 'Buat keperluan apa?' }, { id: 'target', label: 'Hasil akhir yang dikejar?' }],
            caracara: [{ id: 'tema', label: 'Judul?' }, { id: 'metode', label: 'Caranya bagaimana?' }, { id: 'kondisi', label: 'Situasi tempat kerjanya?' }],
            refleksi: [{ id: 'tema', label: 'Judul?' }, { id: 'metode', label: 'Cara evaluasinya?' }, { id: 'durasi', label: 'Berapa sering dilakuin?' }]
        };

export const kalimatBaku = (pilar, data) => {
        if (pilar === 'ladang') return `Saya berbagi pengalaman [${data.objek || '...'}] dengan cara [${data.metode || '...'}] di situasi [${data.kondisi || '...'}].`;
        if (pilar === 'alat') return `Saya berbagi pengalaman [${data.fungsi || '...'}] pakai bahan [${data.material || '...'}] dengan cara kerja [${data.mekanisme || '...'}].`;
        if (pilar === 'jualan') return `Saya berbagi pengalaman [${data.produk || '...'}] di [${data.lokasi || '...'}] dengan modal [${data.modal || '...'}] dan targetnya [${data.metrik || '...'}].`;
        if (pilar === 'konten') return `Saya berbagi pengalaman [${data.platform || '...'}] bahas soal [${data.topik || '...'}] buat [${data.audiens || '...'}].`;
        if (pilar === 'keuangan') return `Saya berbagi pengalaman [${data.aset || '...'}] pakai strategi [${data.strategi || '...'}] dengan batasan risiko [${data.risiko || '...'}].`;
        if (pilar === 'digital') return `Saya berbagi pengalaman [${data.teknologi || '...'}] untuk [${data.kasus || '...'}] dengan target [${data.target || '...'}].`;
        if (pilar === 'caracara') return `Saya berbagi pengalaman [${data.tema || '...'}] dengan cara [${data.metode || '...'}] di situasi [${data.kondisi || '...'}].`; // <-- FIX: Properti disesuaikan dengan template inputnya
        if (pilar === 'refleksi') return `Saya berbagi pengalaman [${data.tema || '...'}] dengan cara [${data.metode || '...'}] secara [${data.durasi || '...'}].`;
        return "";
    };

// Pengganti AI: teks ilmu dirakit dari jawaban warga sendiri di gate 1 dan 2.
export function rakitIlmu(d) {
  const h = d.gate_2_hipotesis || {};
  const bersih = (t) => String(t || "").trim();
  const isian = (ISIAN[d.pilar_bidang] || []).filter((f) => bersih(d.micro_inputs?.[f.id]));
  return [
    bersih(d.judul_eksperimen),
    // Kalimat ringkas hanya dipakai bila semua isian terisi, tanpa tanda kurung.
    isian.length && isian.length === (ISIAN[d.pilar_bidang] || []).length ? kalimatBaku(d.pilar_bidang, d.micro_inputs).replace(/[[\]]/g, "") : "",
    isian.length ? "Gambaran:\n" + isian.map((f) => "- " + f.label.replace(/\?$/, "") + ": " + bersih(d.micro_inputs[f.id])).join("\n") : "",
    "Langkah-langkah:\n" + bersih(h.taktik),
    "Kalau ada masalah:\n" + bersih(h.baseline),
    "Tanda berhasil:\n" + bersih(h.target),
  ].filter(Boolean).join("\n\n");
}
