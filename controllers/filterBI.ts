// Slicer BI Superrole (murni, tanpa React/Firebase): baca filter dari query string dan pilih agregat anonim
// stats/system|slot|waktu yang cocok. Hanya mengubah tampilan; data sumber tidak pernah diubah.
// Dipakai Ringkasan Sistem, dan bisa dipakai chatbot / drill-through lewat useFilterBI.
import { KATEGORI, SLOTS } from "../models/slots.ts";
import type { DeretHarian, DurasiAgg, KelompokUsia, RentangSebaran, SebaranAgg, StatsSlot, StatsSystem, StatsWaktu, StatusAgg } from "../models/statsTypes.ts";
import type { Kategori } from "../models/types.ts";
import { BULAN, drillWaktu } from "./ruangController.ts";

export interface FilterBI {
  kategori: Kategori | null;
  tahun: string | null;
  kuartal: string | null; // "Q1".."Q4", hanya berlaku bila tahun dipilih
  kelompok: string | null; // "K1".."Kk"
}
const KUNCI_FILTER = ["kategori", "tahun", "kuartal", "kelompok"] as const;
export const FILTER_KOSONG: FilterBI = { kategori: null, tahun: null, kuartal: null, kelompok: null };
export const KUARTAL = ["Q1", "Q2", "Q3", "Q4"];
export const USIA: KelompokUsia[] = ["0-30", "31-90", ">90"];
export const SEBARAN: RentangSebaran[] = ["0-25", "26-50", "51-75", "76-100"];

/** Query string adalah input pengguna: nilai yang tidak dikenal diabaikan (dianggap "Semua"). */
export function bacaFilter(sp: { get(k: string): string | null }): FilterBI {
  const kat = sp.get("kategori"), t = sp.get("tahun"), q = sp.get("kuartal"), g = sp.get("kelompok");
  const tahun = t && /^\d{4}$/.test(t) ? t : null;
  return {
    kategori: KATEGORI.includes(kat as Kategori) ? (kat as Kategori) : null,
    tahun,
    kuartal: tahun && q && KUARTAL.includes(q) ? q : null,
    kelompok: g && /^K\d{1,2}$/.test(g) ? g : null,
  };
}

/** "?..." berisi filter aktif + parameter lain yang sudah ada di URL (tanpa filter kosong). */
export function queryFilter(f: FilterBI, lain = ""): string {
  const q = new URLSearchParams(lain);
  for (const k of KUNCI_FILTER) {
    const v = f[k];
    if (v) q.set(k, v);
    else q.delete(k);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const kodePeriode = (f: FilterBI) => (f.tahun ? (f.kuartal ? `${f.tahun}-${f.kuartal}` : f.tahun) : "Semua");
export const adaFilter = (f: FilterBI) => KUNCI_FILTER.some((k) => f[k]);
export function labelFilter(f: FilterBI) {
  const x = [f.kategori ?? "Semua kategori", f.tahun ? `${f.tahun}${f.kuartal ? ` ${f.kuartal}` : ""}` : "Semua periode", f.kelompok ? `Kelompok ${f.kelompok}` : "Semua kelompok ruang"];
  return x.join(", ");
}

/** Deret harian -> argumen drillWaktu: tanggal (pukul 12.00 WIB) + bobot pengajuan/keputusan per tanggal. */
export const harianKeWaktu = (d: DeretHarian) => ({
  waktu: d.map((r) => `${r[0]}T12:00:00+07:00`),
  pengajuan: d.map((r) => r[1]),
  keputusan: d.map((r) => r[2]),
});

/** Tren satu level di bawah filter periode: semua periode -> per kuartal, tahun -> per bulan, kuartal -> per bulan. */
function trenBI(deret: DeretHarian, f: FilterBI, tahunAda: string[]) {
  const paths = !f.tahun ? tahunAda.map((y) => [y]) : !f.kuartal ? KUARTAL.map((q) => [f.tahun!, q]) : [[f.tahun, f.kuartal]];
  const h = harianKeWaktu(deret);
  const seri = (bobot: number[]) => paths.flatMap((p) => drillWaktu(h.waktu, p, bobot).map((b) => ({ label: f.tahun ? b.label : `${b.label} ${p[0].slice(2)}`, jumlah: b.jumlah })));
  const p = seri(h.pengajuan), k = seri(h.keputusan);
  return { level: f.tahun ? "bulan" : "kuartal", labels: p.map((b) => b.label), pengajuan: p.map((b) => b.jumlah), keputusan: k.map((b) => b.jumlah) };
}

/** Jalur drill waktu di URL: "2026.Q1.Mar.12" (1-4 level). Input pengguna: berhenti di bagian pertama yang tidak dikenal. */
export function bacaJalur(x: string | null): string[] {
  const p = (x ?? "").split(".");
  const sah = [/^\d{4}$/, /^Q[1-4]$/, new RegExp(`^(${BULAN.join("|")})$`), /^([1-9]|[12]\d|3[01])$/];
  const n = sah.findIndex((re, i) => !re.test(p[i] ?? ""));
  return p.slice(0, n < 0 ? 4 : n);
}

/** Drill-through tren: baris harian yang cocok dengan jalur drill, plus jumlah per kategori (kategori yang tidak ada di dokumen dilewati). */
export function detailWaktu(w: StatsWaktu, f: FilterBI, jalur: string[]) {
  const kel = w.kelompok?.[f.kelompok ?? "Semua"];
  const deret = kel?.[f.kategori ?? "Semua"];
  if (!kel || !deret) return null;
  const cocok = ([t]: DeretHarian[number]) => {
    const m = Number(t.slice(5, 7)) - 1;
    const p = [t.slice(0, 4), `Q${Math.floor(m / 3) + 1}`, BULAN[m], String(Number(t.slice(8)))];
    return jalur.every((x, i) => p[i] === x);
  };
  const jumlah = (d: DeretHarian) => d.filter(cocok).reduce((a, r) => ({ pengajuan: a.pengajuan + r[1], keputusan: a.keputusan + r[2] }), { pengajuan: 0, keputusan: 0 });
  return {
    harian: deret.filter(cocok),
    total: jumlah(deret),
    kategori: (f.kategori ? [f.kategori] : KATEGORI).flatMap((k) => (kel[k] ? [{ kategori: k, ...jumlah(kel[k]) }] : [])),
  };
}

export const tahunTersedia = (s: StatsSystem) => (s.periode ?? []).map((x) => x.kode).filter((x) => /^\d{4}$/.test(x));
export const kuartalTersedia = (s: StatsSystem, tahun: string) => KUARTAL.filter((q) => s.periode?.some((x) => x.kode === `${tahun}-${q}`));

interface BarisKelengkapan {
  kode: string; // kategori atau id_slot
  label: string;
  kategori: Kategori;
  agg: StatusAgg;
  persen: number; // terisi / kapasitas
}

export interface RingkasanBI {
  periode: string;
  asof: string;
  n_ruang: number;
  status: StatusAgg; // kategori aktif (atau "Semua")
  /** posisi per akhir periode, per kategori dan per slot; sumber drill-down kelengkapan */
  kategori: Record<string, StatusAgg>;
  slot: Record<string, StatusAgg>;
  antrean: Record<KelompokUsia, number>;
  durasi: DurasiAgg;
  /** pembanding per kategori (kategori aktif saja bila filter Kategori dipilih) */
  durasiKategori: Partial<Record<Kategori, DurasiAgg>>;
  antreanKategori: Partial<Record<Kategori, Record<KelompokUsia, number>>>;
  /** sebaran kelengkapan antarruang ("Semua" + per kategori); null = seed lama tanpa data sebaran */
  sebaran: Record<string, SebaranAgg> | null;
  /** anomali waktu per bulan di dalam periode (kategori & kelompok aktif); null = seed lama */
  anomali: [string, number][] | null;
  /** riwayat kejadian harian (kategori & kelompok aktif) untuk drill-down tren */
  deret: DeretHarian;
  tren: ReturnType<typeof trenBI>;
}

const persenTerisi = (a: StatusAgg) => (a.kapasitas ? Math.round((1000 * a.terisi) / a.kapasitas) / 10 : 0);

/** Drill kelengkapan: tanpa kategori -> 4 baris kategori; dengan kategori -> baris tiap slot di kategori itu. */
export function drillKelengkapan(r: RingkasanBI, kategori: Kategori | null): BarisKelengkapan[] {
  return kategori
    ? SLOTS.filter((x) => x.kategori === kategori).map((x) => ({ kode: x.id_slot, label: `${x.id_slot} ${x.nama}`, kategori, agg: r.slot[x.id_slot], persen: persenTerisi(r.slot[x.id_slot]) }))
    : KATEGORI.map((x) => ({ kode: x, label: x, kategori: x, agg: r.kategori[x], persen: persenTerisi(r.kategori[x]) }));
}

/** Pilih agregat untuk filter aktif. null = kombinasi filter tidak ada di data (mis. tahun/kelompok tak dikenal). */
/** Bulan "YYYY-MM" yang masuk periode filter (semua / tahun / kuartal). */
export function bulanDalamPeriode(m: string, f: FilterBI) {
  if (!f.tahun) return true;
  if (!m.startsWith(`${f.tahun}-`)) return false;
  return !f.kuartal || Math.ceil(Number(m.slice(5, 7)) / 3) === Number(f.kuartal[1]);
}

export function ringkasBI(f: FilterBI, s: StatsSystem, slot: StatsSlot, w: StatsWaktu): RingkasanBI | null {
  const p = kodePeriode(f), g = f.kelompok ?? "Semua", k = f.kategori ?? "Semua";
  // ?. juga menangani stats lama (sebelum ada dimensi periode) yang belum di-seed ulang
  const sp = slot.periode?.[p]?.kelompok[g], durasi = s.durasi?.[p]?.[g]?.[k], antrean = s.antrean?.[p]?.[g]?.[k], deret = w.kelompok?.[g]?.[k];
  if (!sp || !durasi || !antrean || !deret) return null;
  const kats = f.kategori ? [f.kategori] : KATEGORI;
  return {
    periode: p,
    asof: slot.periode[p].asof,
    n_ruang: sp.n_ruang,
    status: sp.kategori[k],
    kategori: sp.kategori,
    slot: sp.slot,
    antrean,
    durasi,
    durasiKategori: Object.fromEntries(kats.map((x) => [x, s.durasi[p][g][x]])),
    antreanKategori: Object.fromEntries(kats.map((x) => [x, s.antrean[p][g][x]])),
    sebaran: s.sebaran?.[p]?.[g] ?? null,
    anomali: s.anomali_bulan?.[g]?.[k]?.filter(([m]) => bulanDalamPeriode(m, f)) ?? null,
    deret,
    tren: trenBI(deret, f, tahunTersedia(s)),
  };
}

/** Kode kuartal atau tahun tepat sebelum periode filter; "Semua" berakhir di kuartal terakhir, jadi pembandingnya kuartal sebelum itu. null = tidak ada. */
export function periodeSebelum(f: FilterBI, s: StatsSystem): string | null {
  const kode = (s.periode ?? []).map((x) => x.kode).filter((x) => (f.tahun && !f.kuartal ? /^\d{4}$/ : /-Q/).test(x)).sort();
  const i = f.tahun ? kode.indexOf(kodePeriode(f)) : kode.length - 1;
  return kode[i - 1] ?? null;
}

/** Perubahan KPI dari periode sebelumnya. Durasi hanya dibandingkan bila filter periode aktif, karena "Semua" mencakup seluruh riwayat. */
export function perubahanBI(f: FilterBI, r: RingkasanBI, s: StatsSystem, slot: StatsSlot, w: StatsWaktu) {
  const kode = periodeSebelum(f, s);
  const lalu = kode && ringkasBI({ ...f, tahun: kode.slice(0, 4), kuartal: kode.slice(5) || null }, s, slot, w);
  if (!lalu) return null;
  const menunggu = (x: RingkasanBI) => USIA.reduce((a, u) => a + x.antrean[u], 0);
  const beda = (a: number, b: number) => Math.round(10 * (a - b)) / 10;
  return {
    dari: kode.length > 4 ? `${kode.slice(5)} ${kode.slice(0, 4)}` : kode,
    kelengkapan: beda(persenTerisi(r.status), persenTerisi(lalu.status)),
    menunggu: menunggu(r) - menunggu(lalu),
    durasi: f.tahun && r.durasi.median_jam !== null && lalu.durasi.median_jam !== null ? beda(r.durasi.median_jam, lalu.durasi.median_jam) : null,
  };
}

/** Persen kelengkapan di akhir tiap kuartal (sampai akhir periode filter), satu deret per kategori. */
export function trenKelengkapan(f: FilterBI, s: StatsSystem, slot: StatsSlot) {
  const asof = slot.periode[kodePeriode(f)].asof, g = f.kelompok ?? "Semua";
  const kuartal = s.periode.filter((x) => x.kode.includes("-Q") && x.asof <= asof);
  return {
    labels: kuartal.map((x) => `${x.kode.slice(5)} ${x.kode.slice(2, 4)}`),
    deret: (f.kategori ? [f.kategori] : KATEGORI).map((kategori) => ({ kategori, nilai: kuartal.map((x) => Math.round(persenTerisi(slot.periode[x.kode].kelompok[g].kategori[kategori]))) })),
  };
}

export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Jumlah kejadian per bulan dan per hari, plus tanggal teramai: untuk pertanyaan "kapan paling tinggi". */
export function puncak(deret: DeretHarian, f: FilterBI) {
  const d = deret.filter(([t]) => bulanDalamPeriode(t.slice(0, 7), f));
  const jumlah = (i: 1 | 2, kunci: (t: string) => string) => {
    const x: Record<string, number> = {};
    for (const r of d) x[kunci(r[0])] = (x[kunci(r[0])] ?? 0) + r[i];
    return x;
  };
  // puncak dihitung di sini: model bahasa pernah salah memilih angka terbesar dari daftar
  const teramai = (x: Record<string, number>) => {
    const maks = Math.max(0, ...Object.values(x));
    return { jumlah: maks, kapan: Object.keys(x).filter((k) => maks && x[k] === maks) };
  };
  const satu = (i: 1 | 2) => {
    const per_bulan = jumlah(i, (t) => t.slice(0, 7)), per_hari = jumlah(i, (t) => HARI[new Date(t).getUTCDay()]);
    return { bulan_teramai: teramai(per_bulan), hari_teramai: teramai(per_hari), tanggal_teramai: teramai(jumlah(i, (t) => t)), per_bulan, per_hari };
  };
  return { pengajuan: satu(1), keputusan: satu(2) };
}
