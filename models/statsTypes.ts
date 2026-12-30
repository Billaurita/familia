// Bentuk dokumen stats/* yang ditulis scripts/seed.mjs dari data/seed.json (scripts/prepare_data.py).
// Kunci kelompok: "Semua" atau "K1".."Kk" (kelompok cluster Ward); tidak ada id_ruang selain sampel_ruang.
// Kunci periode: "Semua" (posisi acuan), "2025", "2025-Q1", ... Ukuran posisi dihitung per akhir periode (`asof`),
// durasi memakai keputusan yang diputus di dalam periode.
import type { Kategori } from "./types";

/** id dokumen stats/*; waktu_<Kategori> hanya ada bila stats/waktu dipecah (lihat StatsWaktu). */
export type StatsId = "system" | "waktu" | `waktu_${Kategori}` | "slot" | "model" | "cluster" | "nlp";
export type KelompokUsia = "0-30" | "31-90" | ">90";
export interface DurasiAgg {
  n: number;
  karantina: number; // keputusan < pengajuan, tidak ikut histogram/median/p90
  histogram: Record<"0-12" | "12-24" | "24-36" | "36-48" | ">48", number>; // jam, batas kiri inklusif
  median_jam: number | null;
  p90_jam: number | null;
}
/** Jumlah ruang per rentang persen slot terisi (batas kanan inklusif) + ruang yang semua slotnya terisi. */
export type RentangSebaran = "0-25" | "26-50" | "51-75" | "76-100";
export type SebaranAgg = Record<RentangSebaran, number> & { lengkap: number };
export interface StatusAgg {
  kapasitas: number; // n_ruang × jumlah slot
  ruang_terisi: number;
  terisi: number;
  kosong: number;
  disetujui: number;
  menunggu: number;
  revisi: number;
  median_usia_hari: number | null;
  usia: Record<KelompokUsia, number>; // jumlah arsip terisi per usia pembaruan pada `asof`
}
export interface StatsSystem {
  ref: string;
  ruang_aktif: number;
  rata_kelengkapan: number;
  pengajuan_menunggu: number;
  median_durasi_jam: number;
  kelengkapan_kategori: Record<string, number>;
  usia_persen: Record<KelompokUsia, number>;
  tren_bulanan: { bulan: string; pengajuan: number; keputusan: number }[];
  sampel_ruang: { id_ruang: string; jumlah_pengelola: number; jumlah_arsip: number }[];
  periode: { kode: string; asof: string }[];
  kelompok_ruang: { kelompok: string; n_ruang: number }[];
  /** [periode][kelompok][kategori "Semua" | Kategori] */
  durasi: Record<string, Record<string, Record<string, DurasiAgg>>>;
  /** antrean menunggu per akhir periode: [periode][kelompok][kategori][kelompok usia tunggu] */
  antrean: Record<string, Record<string, Record<string, Record<KelompokUsia, number>>>>;
  /** sebaran kelengkapan antarruang per akhir periode: [periode][kelompok][kategori "Semua" | Kategori]. Opsional: seed lama belum punya. */
  sebaran?: Record<string, Record<string, Record<string, SebaranAgg>>>;
  /** keputusan anomali (dikarantina) per bulan keputusan: [kelompok][kategori] -> [["YYYY-MM", n]]. Opsional: seed lama belum punya. */
  anomali_bulan?: Record<string, Record<string, [string, number][]>>;
  /** asal data: selalu dataset simulasi (seed.json). Opsional: seed lama. */
  meta?: { sumber: "demo"; dibangun?: string; dataset?: string; diperbarui?: string };
  kualitas: {
    awal: Record<string, number>;
    akhir: Record<string, number>;
    duplikat_identik: Record<string, number>;
    jumlah_elemen_kosong: number;
    catatan_kosong: number;
    kunci_yatim: number;
    pasangan_ganda: number;
    anomali_waktu: number;
  };
}
export type DeretHarian = [string, number, number][]; // [tanggal WIB "YYYY-MM-DD", pengajuan, keputusan], hanya tanggal yang ada kejadiannya
/**
 * stats/waktu: [kelompok "Semua" | "K1"..][kategori "Semua" | Kategori] -> deret harian.
 * Bila dokumen > 900 KB, prepare_data.py memecahnya: stats/waktu hanya berisi kategori "Semua" dan `pecah`
 * (daftar kategori), sedangkan stats/waktu_<Kategori> berisi kategori itu saja dengan bentuk yang sama.
 */
export interface StatsWaktu {
  ref: string;
  pecah?: Kategori[];
  kelompok: Record<string, Partial<Record<"Semua" | Kategori, DeretHarian>>>;
}
/** stats/slot: posisi per akhir periode, per slot (S01..K03) dan per kategori ("Semua" + 4 kategori), per kelompok. */
export interface StatsSlot {
  ref: string;
  periode: Record<string, { asof: string; kelompok: Record<string, { n_ruang: number; slot: Record<string, StatusAgg>; kategori: Record<string, StatusAgg> }> }>;
}
export interface Metrik {
  mae: number;
  rmse: number;
  mape: number;
  r2: number;
}
/** Evaluasi kedua model pada baris uji yang sama; tanggal_* = waktu pengajuan data uji, n_mape = baris uji dengan aktual > 0 jam. */
interface EvaluasiModel {
  xgboost: Metrik;
  median: Metrik;
  n_uji: number;
  n_mape: number;
  tanggal_awal: string;
  tanggal_akhir: string;
  putus_akhir: string;
}
export interface StatsModel {
  xgboost: Metrik;
  median: Metrik;
  /** Opsional: seed lama belum punya. */
  evaluasi?: EvaluasiModel;
  median_latih: number;
  n_latih: number;
  n_uji: number;
  n_demo_desember: number;
  scatter: [number, number][];
  galat_terbesar: { id_versi: string; aktual: number; prediksi: number };
  fitur: string[];
  /** pengajuan Desember (dipisahkan dari latih/uji); aktual_jam null bila menunggu atau keputusannya anomali. Opsional: seed lama. */
  prediksi_desember?: { id_versi: string; prediksi_jam: number; status: "Menunggu" | "Diputuskan"; aktual_jam: number | null }[];
}
export interface StatsCluster {
  k: number;
  tinggi_potong: number;
  alasan: string;
  dendrogram: { icoord: number[][]; dcoord: number[][] };
  kelompok: { kelompok: number; n_ruang: number; terisi_persen: number; menunggu_persen: number; median_usia_hari: number }[];
  kelompok_demo: number;
}
export interface StatsNlp {
  pasangan: string[];
  kemiripan_bow_unigram: number;
  kemiripan_tfidf_bigram: number;
  top_bow: [string, number][];
  top_idf: [string, number][];
  catatan: string;
  /** IDF seluruh kosakata TfidfVectorizer(ngram_range=(1, 2)); kosakata BoW unigram = kuncinya yang tanpa spasi. Opsional: seed lama. */
  idf?: Record<string, number>;
  /** pasangan contoh yang dihitung di Python (cosine_similarity) */
  contoh?: { a: string; b: string; bow: number; tfidf: number }[];
}
