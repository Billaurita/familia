// Hitungan posisi arsip satu ruang (murni, tanpa Firebase): aplikasi keluarga dan ruang contoh BI.
import { KATEGORI, SLOTS } from "../models/slots.ts";
import type { Arsip, Kategori, Pemeriksaan, Pengajuan, Slot, Status } from "../models/types.ts";

export interface VersiRow {
  v: Pengajuan;
  cek?: Pemeriksaan;
  status: Status;
}

export interface Posisi {
  slot: Slot;
  arsip?: Arsip;
  terkini?: VersiRow;
  riwayat: VersiRow[]; // terbaru dulu
  status: Status;
  usia?: number; // hari sejak pembaruan terakhir
}

interface AntreanRow {
  v: Pengajuan;
  slot: Slot;
  arsip: Arsip;
}

const HARI = 86_400_000;
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const kelompokUsia = (d: number) => (d <= 30 ? "0-30 hari" : d <= 90 ? "31-90 hari" : "> 90 hari");

/** Urutkan versi: waktu_ubah, lalu versi_ke terbesar bila waktunya sama (aturan Kamus). */
const urutVersi = (a: Pengajuan, b: Pengajuan) =>
  a.waktu_ubah === b.waktu_ubah ? a.versi_ke - b.versi_ke : a.waktu_ubah < b.waktu_ubah ? -1 : 1;

/**
 * `cek` null = tanpa alur pemeriksaan: setiap versi langsung Tersimpan (aplikasi keluarga, lihat hitungArsip).
 * `slots`: 14 slot acuan BI secara bawaan.
 */
export function hitungRuang(arsip: Arsip[], ver: Pengajuan[], pemeriksaan: Pemeriksaan[] | null, now = new Date(), slots: Slot[] = SLOTS) {
  const cek = pemeriksaan ?? [];
  const statusDari = (c?: Pemeriksaan): Status => c?.keputusan ?? (pemeriksaan ? "Menunggu" : "Tersimpan");
  const cekBy = new Map(cek.map((c) => [c.id_versi, c]));
  const verBy = new Map<string, Pengajuan[]>();
  // aplikasi: nomor versi dari transaksi server, bukan jam perangkat
  const urut = pemeriksaan ? urutVersi : (a: Pengajuan, b: Pengajuan) => a.versi_ke - b.versi_ke || urutVersi(a, b);
  for (const v of [...ver].sort(urut)) verBy.set(v.id_arsip, [...(verBy.get(v.id_arsip) ?? []), v]);
  const arsipBySlot = new Map(arsip.map((a) => [a.id_slot, a]));

  // Posisi terkini: semua pasangan ruang-slot (slot kosong tetap ada)
  const posisi: Posisi[] = slots.map((slot) => {
    const a = arsipBySlot.get(slot.id_slot);
    const riwayat = (a ? verBy.get(a.id_arsip) ?? [] : [])
      .map((v) => ({ v, cek: cekBy.get(v.id_versi), status: statusDari(cekBy.get(v.id_versi)) }))
      .reverse();
    const terkini = riwayat[0];
    if (!a || !terkini) return { slot, arsip: a, riwayat, status: "Kosong" as Status };
    const usia = Math.floor((now.getTime() - new Date(terkini.v.waktu_ubah).getTime()) / HARI);
    return { slot, arsip: a, terkini, riwayat, status: terkini.status, usia };
  });

  const terisi = posisi.filter((p) => p.status !== "Kosong");
  const perKategori = KATEGORI.map((k) => {
    const ps = posisi.filter((p) => p.slot.kategori === k);
    const n = ps.filter((p) => p.status !== "Kosong").length;
    return { kategori: k, terisi: n, total: ps.length, kosong: ps.length - n };
  });
  const usia: Record<string, number> = { "0-30 hari": 0, "31-90 hari": 0, "> 90 hari": 0 };
  for (const p of terisi) usia[kelompokUsia(p.usia!)]++;

  // Antrean: setiap versi tanpa keputusan, paling lama menunggu dulu
  const antrean: AntreanRow[] = ver
    .filter((v) => pemeriksaan && !cekBy.has(v.id_versi))
    .sort(urutVersi)
    .flatMap((v) => {
      const a = arsip.find((x) => x.id_arsip === v.id_arsip);
      const slot = a && slots.find((s) => s.id_slot === a.id_slot);
      return a && slot ? [{ v, arsip: a, slot }] : [];
    });

  const durasi = cek.flatMap((c) => {
    const v = ver.find((x) => x.id_versi === c.id_versi);
    const jam = v ? (new Date(c.waktu_putus).getTime() - new Date(v.waktu_ubah).getTime()) / 3_600_000 : -1;
    return jam >= 0 ? [{ jam, waktu: c.waktu_putus }] : []; // keputusan < pengajuan = anomali, dikecualikan
  });
  const bulanIni = now.toISOString().slice(0, 7);
  const putusBulanIni = cek.filter((c) => c.waktu_putus.slice(0, 7) === bulanIni);

  return {
    posisi,
    perKategori,
    usia,
    antrean,
    kosong: posisi.filter((p) => p.status === "Kosong"),
    tinjau: terisi.filter((p) => p.usia! > 90).sort((a, b) => b.usia! - a.usia!),
    kpi: {
      total: posisi.length,
      terisi: terisi.length,
      persen: Math.round((100 * terisi.length) / posisi.length),
      kategoriLengkap: perKategori.filter((k) => k.kosong === 0).length,
      disetujui: terisi.filter((p) => p.status === "Disetujui").length,
      menunggu: terisi.filter((p) => p.status === "Menunggu").length,
      revisi: terisi.filter((p) => p.status === "Revisi").length,
      perluDitinjau: terisi.filter((p) => p.usia! > 90).length,
      medianUsia: median(terisi.map((p) => p.usia!)),
      versiMenunggu: antrean.length,
      medianDurasiJam: median(durasi.map((d) => d.jam)),
      paling_lama_jam: antrean[0] ? (now.getTime() - new Date(antrean[0].v.waktu_ubah).getTime()) / 3_600_000 : 0,
      putusBulanIni: putusBulanIni.length,
      setujuBulanIni: putusBulanIni.filter((c) => c.keputusan === "Disetujui").length,
    },
  };
}

export type DataRuang = ReturnType<typeof hitungRuang>;

export const filterKategori = (d: DataRuang, k?: Kategori | null) => (k ? d.posisi.filter((p) => p.slot.kategori === k) : d.posisi);

// ---- Drill-down waktu: tahun -> kuartal -> bulan -> tanggal ----
export const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const LEVEL = ["Tahun", "Kuartal", "Bulan", "Tanggal"] as const;

/**
 * path = [] | [tahun] | [tahun, kuartal] | [tahun, kuartal, bulan]. Mengembalikan batang untuk level berikutnya.
 * `bobot` (opsional, sejajar dengan `waktu`) = jumlah kejadian per waktu, untuk agregat harian; default 1 per waktu.
 */
export function drillWaktu(waktu: string[], path: string[], bobot?: number[]) {
  const wib = waktu.map((w) => new Date(new Date(w).getTime() + 7 * 3_600_000)); // geser ke WIB
  const parts = (d: Date) => {
    const m = d.getUTCMonth();
    return [String(d.getUTCFullYear()), `Q${Math.floor(m / 3) + 1}`, BULAN[m], String(d.getUTCDate())];
  };
  const rows = wib.map((d, i) => ({ p: parts(d), n: bobot?.[i] ?? 1 })).filter((r) => path.every((x, i) => r.p[i] === x));
  const lvl = path.length;
  let labels: string[];
  if (lvl === 0) labels = [...new Set(rows.map((r) => r.p[0]))].sort();
  else if (lvl === 1) labels = ["Q1", "Q2", "Q3", "Q4"];
  else if (lvl === 2) labels = BULAN.slice((Number(path[1][1]) - 1) * 3, Number(path[1][1]) * 3);
  else labels = [...new Set(rows.map((r) => r.p[3]))].sort((a, b) => Number(a) - Number(b));
  return labels.map((label) => ({ label, jumlah: rows.filter((r) => r.p[lvl] === label).reduce((s, r) => s + r.n, 0) }));
}
