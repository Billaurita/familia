// Chatbot BI Superrole: tanya-jawab atas agregat anonim semua ruang (stats/*) dan metadata R-DEMO.
// Tanpa LLM: setiap jawaban dihitung dari ringkasBI (angka yang sama dengan kartu Ringkasan Sistem) atau
// dari hitungRuang R-DEMO. Tidak ada isi dokumen yang dibaca maupun dikirim ke mana pun.
import { fmtAngka, fmtTanggal, fmtWaktu } from "../lib/format.ts";
import type { StatsModel, StatsSlot, StatsSystem, StatsWaktu } from "../models/statsTypes.ts";
import { RUANG_DEMO } from "./arsipBI.ts";
import { jawab, KAT } from "./chatController.ts";
import { drillKelengkapan, FILTER_KOSONG, KUARTAL, labelFilter, puncak, queryFilter, ringkasBI, tahunTersedia, USIA, type FilterBI, type RingkasanBI } from "./filterBI.ts";
import type { DataRuang } from "./ruangController.ts";

/**
 * Sinonim -> ukuran BI. Edit di sini saja (dokumentasi di README). Urutan kunci = prioritas bila satu
 * pertanyaan memuat beberapa ukuran ("cluster" + ukuran lain = bandingkan antar kelompok ruang).
 * Huruf kecil; akhiran "-nya" otomatis dikenali (antreannya, durasinya).
 */
export const SINONIM_BI = {
  menunggu: ["menunggu", "antre", "antrean", "antrian", "pending", "belum diputus", "belum diperiksa"],
  kosong: ["kosong", "belum terisi", "belum diisi", "belum ada", "hilang"],
  durasi: ["durasi", "waktu penanganan", "lama keputusan", "lama proses", "waktu keputusan"],
  usia: ["usia", "umur", "kedaluwarsa", "lama tidak diperbarui", "usang", "usia pembaruan"],
  revisi: ["revisi", "ditolak", "perbaiki", "diperbaiki"],
  disetujui: ["disetujui", "lolos", "approved", "diterima"],
  ruang: ["ruang aktif", "jumlah ruang", "berapa ruang", "banyak ruang"],
  model: ["r2", "r²", "mae", "rmse", "mape", "akurasi model", "akurasi", "model prediksi"],
  cluster: ["cluster", "klaster", "kelompok ruang"],
  kelengkapan: ["kelengkapan", "lengkap", "progres", "persen terisi", "terisi", "persentase"],
  ramai: ["kapan", "teramai", "paling ramai", "hari apa", "bulan apa", "tanggal berapa"],
} as const;
export type Ukuran = keyof typeof SINONIM_BI;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RE_UKURAN = Object.entries(SINONIM_BI).map(([k, xs]) => [k as Ukuran, new RegExp(`(^|[^a-z0-9²])(${xs.map(esc).join("|")})(nya)?(?=$|[^a-z0-9²])`)] as const);

// Di luar batas akses: nilai uang/aset, nama orang, nomor identitas, isi dokumen, ruang selain R-DEMO.
const TERLARANG: [RegExp, string][] = [
  [/\bnilai\b(?!.*\b(r2|r²|mae|rmse|mape|model|akurasi)\b)|\bharga|\brupiah\b|\brp\b|\bnominal\b|\buang\b|\bsaldo\b|\bwarisan\b/, "Familia tidak menyimpan nilai aset atau nilai uang."],
  [/\bnama\b|\bsiapa\b|\bpengelola(nya)?\b.*\bsiapa\b/, "Chatbot BI tidak menampilkan nama orang."],
  [/\bnik\b|\bnomor (identitas|ktp|kk|induk)|\bno\.? ?(ktp|kk)\b|\bpaspor\b|\bnpwp\b/, "Nomor identitas tidak pernah dibaca."],
  [/\bisi (dokumen|arsip|berkas)|\balamat\b|\bjudul arsip\b|\bcatatan arsip\b/, "Isi dokumen tidak pernah dibaca."],
  [/\bruang lain\b|\bkeluarga lain\b|\br-(?!demo\b)[a-z0-9]{3,}\b/, `Rincian hanya tersedia untuk ruang ${RUANG_DEMO}. Ruang lain hanya ada sebagai angka gabungan.`],
];
const DEMO = /\br-?demo\b|\bruang demo\b|\bar-\d+\b/;

export interface KonteksBI {
  ukuran?: Ukuran;
  pembanding?: Ukuran; // ukuran yang dibandingkan antar kelompok saat ukuran = cluster
  lingkup?: "agregat" | "demo";
  demo?: Parameters<typeof jawab>[2];
}
const UKURAN_DEMO = ["menunggu", "disetujui", "revisi", "kosong", "kelengkapan", "tinjau", "usia", "total"] as const;
/** Konteks kiriman klien ke server: nilai yang tidak dikenal dibuang. */
export function bacaKonteks(x: unknown): KonteksBI {
  const k = (x ?? {}) as KonteksBI;
  const ukuran = (u: unknown) => (typeof u === "string" && Object.hasOwn(SINONIM_BI, u) ? (u as Ukuran) : undefined);
  return {
    ukuran: ukuran(k.ukuran),
    pembanding: ukuran(k.pembanding),
    lingkup: k.lingkup === "demo" || k.lingkup === "agregat" ? k.lingkup : undefined,
    demo: { intent: UKURAN_DEMO.find((u) => u === k.demo?.intent) },
  };
}
export interface JawabanBI {
  teks: string;
  kueri?: string;
  tidakTersedia?: boolean;
  konteks: KonteksBI;
  /** filter setelah pertanyaan ini (bisa diubah oleh pertanyaan lanjutan) */
  f: FilterBI;
  tautan?: { href: string; label: string };
}
export interface SumberBI {
  system: StatsSystem;
  slot: StatsSlot;
  waktu: StatsWaktu;
  model?: StatsModel | null;
  demo?: DataRuang | null;
}

const persen = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const total = (r: RingkasanBI) => USIA.reduce((a, u) => a + r.antrean[u], 0);
const angka = (n: number) => n.toLocaleString("id-ID");
const TIDAK = "Maaf, datanya tidak tersedia.";

/** Ubah filter dari teks pertanyaan lanjutan ("kalau hanya Dokumen", "di 2026", "kelompok K2", "semua periode"). */
function filterDariTeks(q: string, f: FilterBI): { f: FilterBI; sisa: string } {
  let sisa = q;
  const g = { ...f };
  if (/^\s*(reset|semua|hapus filter)\s*\??$/.test(q) || /\bhapus (semua )?filter\b/.test(q)) return { f: FILTER_KOSONG, sisa: "" };
  if (/\bsemua kategori\b/.test(q)) g.kategori = null;
  if (/\bsemua (periode|tahun|waktu)\b/.test(q)) g.tahun = g.kuartal = null;
  if (/\bsemua (kelompok|ruang)\b/.test(q)) g.kelompok = null;
  // dua kategori atau dua tahun = perbandingan, bukan filter: filter aktif dibiarkan
  const kat = KAT.filter(([, re]) => re.test(q));
  if (kat.length === 1) g.kategori = kat[0][0];
  const th = [...new Set(q.match(/\b20\d{2}\b/g))];
  if (th.length === 1) [g.tahun, g.kuartal] = [th[0], null];
  const kq = q.match(/\b(?:q|kuartal (?:ke-?)?)([1-4])\b/);
  if (kq && g.tahun) g.kuartal = `Q${kq[1]}`;
  const kl = q.match(/\b(?:kelompok|cluster|klaster)\s+k?(\d{1,2})\b|\bk(\d{1,2})\b/);
  if (kl) {
    g.kelompok = `K${kl[1] ?? kl[2]}`;
    sisa = sisa.replace(kl[0], " "); // "kelompok K2" adalah filter, bukan pertanyaan tentang cluster
  }
  return { f: g, sisa };
}

const kueriAgregat = (u: string, f: FilterBI) =>
  `ringkasBI(stats/system, stats/slot, stats/waktu), ukuran = ${u}, periode = ${f.tahun ? f.tahun + (f.kuartal ? "-" + f.kuartal : "")  : "Semua"}, kelompok = ${f.kelompok ?? "Semua"}, kategori = ${f.kategori ?? "Semua"}`;
const kartu = (f: FilterBI, sorot: string) => ({ href: `/admin${queryFilter(f, `sorot=${sorot}`)}`, label: "Lihat kartunya" });

export function jawabBI(pertanyaan: string, src: SumberBI, ctx: KonteksBI, fAwal: FilterBI): JawabanBI {
  const q = pertanyaan.toLowerCase().trim();
  const tolak = TERLARANG.find(([re]) => re.test(q));
  if (tolak) return { teks: `${TIDAK} ${tolak[1]}`, tidakTersedia: true, konteks: ctx, f: fAwal };

  const { f, sisa } = filterDariTeks(q, fAwal);
  const filterBerubah = JSON.stringify(f) !== JSON.stringify(fAwal);
  const disebut = RE_UKURAN.filter(([, re]) => re.test(sisa)).map(([k]) => k);
  const lingkup = DEMO.test(q) ? "demo" : /\b(semua ruang|agregat)\b/.test(q) ? "agregat" : (ctx.lingkup ?? "agregat");

  // ---- Rincian arsip R-DEMO (metadata, via RuangProvider) ----
  if (lingkup === "demo") {
    if (!src.demo) return { teks: `${TIDAK} Metadata ${RUANG_DEMO} belum termuat.`, tidakTersedia: true, konteks: ctx, f: fAwal };
    const id = q.match(/\bar-(\d+)\b/)?.[1];
    const daftar = { href: `/admin/arsip${queryFilter(f)}`, label: `Buka Daftar Arsip ${RUANG_DEMO}` };
    if (id) {
      const kode = `AR-${id.padStart(2, "0")}`;
      const p = src.demo.posisi.find((x) => x.arsip?.id_arsip === kode);
      const konteks = { ...ctx, lingkup } as KonteksBI;
      if (!p?.terkini) return { teks: `${TIDAK} Arsip ${kode} tidak ada di ruang ${RUANG_DEMO}.`, tidakTersedia: true, konteks, f: fAwal };
      return {
        teks: `${kode} (slot ${p.slot.id_slot} ${p.slot.nama}, ${p.slot.kategori}): versi terkini v${p.terkini.v.versi_ke}, status ${p.status}, terakhir diubah ${fmtWaktu(p.terkini.v.waktu_ubah)} WIB (${p.usia} hari lalu), ${p.riwayat.length} versi tercatat.`,
        kueri: `hitungRuang(arsip, pengajuan, pemeriksaan), ruang = ${RUANG_DEMO}, id_arsip = ${kode}`,
        konteks,
        f: fAwal,
        tautan: { href: `/admin/arsip/${kode}${queryFilter(fAwal)}`, label: `Lihat detail ${kode}` },
      };
    }
    // ukuran status/kelengkapan/usia memakai chatbot ruang yang sudah ada, dengan kategori dari filter aktif
    const j = jawab(q, src.demo, { ...ctx.demo, kategori: f.kategori }, RUANG_DEMO);
    const konteks: KonteksBI = { ...ctx, lingkup, demo: j.konteks };
    if (j.tidakTersedia) return { teks: j.teks.replace(/^Maaf, data(nya)? tidak tersedia[^.]*\./, TIDAK), tidakTersedia: true, konteks, f: fAwal };
    return { teks: j.teks, kueri: `hitungRuang(arsip, pengajuan, pemeriksaan), ${j.kueri?.replace("kueri agregat, ", "")}`, konteks, f, tautan: daftar };
  }

  // ---- Agregat anonim semua ruang (stats/*) ----
  let ukuran: Ukuran | undefined = disebut[0] ?? ctx.ukuran;
  let pembanding = disebut.includes("cluster") ? disebut.find((u) => u !== "cluster") : ctx.ukuran === "cluster" && !disebut.length ? ctx.pembanding : undefined;
  if (disebut.includes("cluster")) ukuran = "cluster";
  if (!disebut.length && ctx.ukuran === "cluster" && f.kelompok && f.kelompok !== fAwal.kelompok) {
    // "Untuk kelompok K2?" setelah perbandingan kelompok = tanya ukuran yang sama di kelompok itu
    ukuran = ctx.pembanding;
    pembanding = undefined;
  }
  const konteks: KonteksBI = { ukuran, pembanding, lingkup: "agregat" };
  if (!ukuran) {
    if (filterBerubah) return { teks: `Filter diubah ke ${labelFilter(f)}. Tanyakan ukurannya, misalnya pengajuan menunggu atau kelengkapan.`, kueri: `filter = ${labelFilter(f)}`, konteks, f };
    return {
      teks: `${TIDAK} Coba tanya pengajuan menunggu, slot kosong, kelengkapan, durasi keputusan, usia pembaruan, jumlah ruang, akurasi model, atau kelompok ruang.`,
      tidakTersedia: true,
      konteks: ctx,
      f: fAwal,
    };
  }

  if (ukuran === "model") {
    const m = src.model;
    if (!m) return { teks: `${TIDAK} stats/model belum di-seed.`, tidakTersedia: true, konteks, f: fAwal };
    return {
      teks: `Model XGBoost (prediksi durasi keputusan): MAE ${fmtAngka(m.xgboost.mae)} jam, RMSE ${fmtAngka(m.xgboost.rmse)} jam, MAPE ${fmtAngka(m.xgboost.mape)}%, R² ${fmtAngka(m.xgboost.r2, 2)}. Baseline median: MAE ${fmtAngka(m.median.mae)} jam, R² ${fmtAngka(m.median.r2, 2)}. Diuji pada ${angka(m.n_uji)} keputusan. Filter tidak mengubah angka ini.`,
      kueri: "stats/model, xgboost dan median, tanpa filter",
      konteks,
      f,
      tautan: { href: `/admin/analitik${queryFilter(f)}`, label: "Lihat kartunya" },
    };
  }

  const r = ringkasBI(f, src.system, src.slot, src.waktu);
  if (!r) {
    const tahunAda = tahunTersedia(src.system).join(", ");
    return { teks: `${TIDAK} Kombinasi filter ${labelFilter(f)} tidak ada di data agregat (tahun tersedia: ${tahunAda}, kuartal ${KUARTAL.join("/")}).`, tidakTersedia: true, konteks: ctx, f: fAwal };
  }
  const kueri = kueriAgregat(ukuran === "cluster" ? `${pembanding ?? "n_ruang"} per kelompok` : ukuran, f);
  const di = labelFilter(f);
  const per = fmtTanggal(r.asof);
  const tanyaMana = /\b(mana|paling|terendah|tertinggi|terburuk|terbaik)\b/.test(sisa);

  switch (ukuran) {
    case "menunggu":
      return {
        teks: `Ada ${total(r)} pengajuan menunggu (belum diputus) per ${per}. Menurut lama tunggu: 0-30 hari ${r.antrean["0-30"]}, 31-90 hari ${r.antrean["31-90"]}, lebih dari 90 hari ${r.antrean[">90"]}. Filter: ${di}.`,
        kueri,
        konteks,
        f,
        tautan: kartu(f, "menunggu"),
      };
    case "kosong":
      return { teks: `${angka(r.status.kosong)} slot masih kosong dari kapasitas ${angka(r.status.kapasitas)} slot per ${per}. Filter: ${di}.`, kueri, konteks, f, tautan: kartu(f, "kelengkapan") };
    case "revisi":
    case "disetujui": {
      const n = r.status[ukuran];
      return {
        teks: `${angka(n)} arsip berstatus ${ukuran === "revisi" ? "Revisi" : "Disetujui"} pada versi terkini (${fmtAngka(persen(n, r.status.terisi))}% dari ${angka(r.status.terisi)} arsip terisi) per ${per}. Filter: ${di}.`,
        kueri,
        konteks,
        f,
        tautan: kartu(f, "kelengkapan-drill"),
      };
    }
    case "kelengkapan": {
      if (tanyaMana) {
        const rows = drillKelengkapan(r, f.kategori).sort((a, b) => a.persen - b.persen);
        const lvl = f.kategori ? `Slot ${f.kategori}` : "Kategori";
        const urut = /\b(tertinggi|terbaik|paling lengkap)\b/.test(sisa) && !/tidak lengkap/.test(sisa) ? [...rows].reverse() : rows;
        return {
          teks: `${lvl} dengan kelengkapan ${urut === rows ? "terendah" : "tertinggi"}: ${urut[0].label} (${fmtAngka(urut[0].persen, 0)}%). Urutan: ${urut.map((x) => `${x.label} ${fmtAngka(x.persen, 0)}%`).join(", ")}. Filter: ${di}.`,
          kueri: kueri + ", drillKelengkapan",
          konteks,
          f,
          tautan: kartu(f, "kelengkapan-drill"),
        };
      }
      return {
        teks: `Kelengkapan ${fmtAngka(persen(r.status.terisi, r.status.kapasitas), 0)}%: ${angka(r.status.terisi)} dari ${angka(r.status.kapasitas)} slot terisi per ${per}. Filter: ${di}.`,
        kueri,
        konteks,
        f,
        tautan: kartu(f, "kelengkapan"),
      };
    }
    case "durasi":
      return {
        teks:
          r.durasi.median_jam === null
            ? `Tidak ada keputusan di periode ini (${di}), jadi durasi belum bisa dihitung.`
            : `Median durasi keputusan ${fmtAngka(r.durasi.median_jam)} jam (p90 ${fmtAngka(r.durasi.p90_jam ?? 0)} jam) dari ${r.durasi.n} keputusan. ${r.durasi.karantina} keputusan anomali tidak dihitung. Filter: ${di}.`,
        kueri,
        konteks,
        f,
        tautan: kartu(f, "durasi"),
      };
    case "usia":
      return {
        teks: `Median usia pembaruan ${r.status.median_usia_hari ?? "-"} hari dari ${angka(r.status.terisi)} arsip terisi per ${per}. Yang lebih dari 90 hari ${fmtAngka(persen(r.status.usia[">90"], r.status.terisi))}%, 31-90 hari ${fmtAngka(persen(r.status.usia["31-90"], r.status.terisi))}%, 0-30 hari ${fmtAngka(persen(r.status.usia["0-30"], r.status.terisi))}%. Filter: ${di}.`,
        kueri,
        konteks,
        f,
        tautan: kartu(f, "usia"),
      };
    case "ruang":
      return { teks: `${r.n_ruang} ruang dalam cakupan. Filter: ${di}.`, kueri, konteks, f, tautan: kartu(f, "ruang") };
    case "ramai": {
      const p = puncak(r.deret, f);
      const satu = (x: typeof p.pengajuan) =>
        `bulan ${x.bulan_teramai.kapan.map((b) => fmtTanggal(`${b}-01`).replace(/^\d+ /, "")).join(", ")} (${angka(x.bulan_teramai.jumlah)}), hari ${x.hari_teramai.kapan.join(", ")} (${angka(x.hari_teramai.jumlah)}), tanggal ${x.tanggal_teramai.kapan.map((t) => fmtTanggal(t)).join(", ")} (${angka(x.tanggal_teramai.jumlah)})`;
      const isi = [["Pengajuan", p.pengajuan] as const, ["Keputusan", p.keputusan] as const].filter(([, x]) => x.tanggal_teramai.jumlah);
      if (!isi.length) return { teks: `Tidak ada kejadian di periode ini. Filter: ${di}.`, kueri, konteks, f };
      return { teks: `${isi.map(([n, x]) => `${n} paling tinggi: ${satu(x)}.`).join(" ")} Filter: ${di}.`, kueri, konteks, f, tautan: kartu(f, "tren") };
    }
    case "cluster": {
      const kel = src.system.kelompok_ruang ?? [];
      const nilai = (g: string) => {
        const x = ringkasBI({ ...f, kelompok: g }, src.system, src.slot, src.waktu);
        if (!x) return null;
        if (pembanding === "menunggu") return { v: total(x), t: `${total(x)} menunggu` };
        if (pembanding === "durasi") return x.durasi.median_jam === null ? null : { v: x.durasi.median_jam, t: `median ${fmtAngka(x.durasi.median_jam)} jam` };
        if (pembanding === "kelengkapan") { const p = persen(x.status.terisi, x.status.kapasitas); return { v: p, t: `${fmtAngka(p, 0)}%` }; }
        if (pembanding === "kosong") return { v: x.status.kosong, t: `${angka(x.status.kosong)} slot kosong` };
        return { v: x.n_ruang, t: `${x.n_ruang} ruang` };
      };
      const rows = kel.flatMap((g) => { const v = nilai(g.kelompok); return v ? [{ g: g.kelompok, ...v }] : []; });
      if (!rows.length) return { teks: `${TIDAK} Belum ada kelompok ruang untuk filter ini.`, tidakTersedia: true, konteks, f: fAwal };
      const naik = pembanding === "kelengkapan" ? /\b(terendah|paling tidak|terburuk)\b/.test(sisa) : /\b(terendah|tercepat|terpendek|paling sedikit)\b/.test(sisa);
      const urut = [...rows].sort((a, b) => (naik ? a.v - b.v : b.v - a.v));
      const top = urut[0];
      const fTop = { ...f, kelompok: top.g };
      const sorot = pembanding === "menunggu" ? "menunggu" : pembanding === "durasi" ? "durasi" : pembanding === "kelengkapan" || pembanding === "kosong" ? "kelengkapan" : "ruang";
      return {
        teks: pembanding
          ? `Kelompok ${top.g} paling ${naik ? "rendah" : "tinggi"} (${top.t}). Semua kelompok: ${urut.map((x) => `${x.g} ${x.t}`).join(", ")}. Filter: ${labelFilter({ ...f, kelompok: null })}.`
          : `Ada ${kel.length} kelompok ruang hasil clustering Ward: ${kel.map((g) => `${g.kelompok} (${g.n_ruang} ruang)`).join(", ")}.`,
        kueri: kueriAgregat(`${pembanding ?? "n_ruang"} per kelompok`, { ...f, kelompok: null }),
        konteks,
        f,
        tautan: kartu(fTop, sorot),
      };
    }
  }
  return { teks: TIDAK, tidakTersedia: true, konteks: ctx, f: fAwal };
}

/**
 * Pertanyaan lanjutan bisa mengganti kategori seketika, jadi chatbot butuh deret semua kategori sekaligus.
 * Bila prepare_data.py memecah stats/waktu, gabungkan stats/waktu_<Kategori> ke satu StatsWaktu.
 */
export function gabungWaktu(w: StatsWaktu, bagian: (StatsWaktu | null | undefined)[]): StatsWaktu {
  if (!w.pecah?.length) return w;
  const kelompok = structuredClone(w.kelompok);
  for (const b of bagian) for (const [g, ks] of Object.entries(b?.kelompok ?? {})) Object.assign((kelompok[g] ??= {}), ks);
  return { ...w, kelompok };
}

export const SARAN_BI = [
  "Berapa pengajuan yang menunggu?",
  "Kategori mana yang paling tidak lengkap?",
  "Berapa median durasi keputusan?",
  "Kelompok ruang mana yang antreannya terpanjang?",
  "Bagaimana status AR-04 di R-DEMO?",
];
