// Drill-through Superrole ke ruang contoh R-DEMO di dataset simulasi (murni, tanpa React/Firebase): daftar arsip, tindakan, antrean, bandingkan.
// Hanya metadata (id, slot, versi, waktu, keputusan, catatan proses); isi arsip tidak pernah dibaca dari sini.
import type { Kategori, Status } from "../models/types.ts";
import type { DataRuang, Posisi, VersiRow } from "./ruangController.ts";

export const RUANG_DEMO = "R-DEMO";
export const STATUS_ARSIP = ["Menunggu", "Revisi", "Disetujui"] as const;
type StatusArsip = (typeof STATUS_ARSIP)[number];

/** Query string = input pengguna: status tak dikenal (termasuk "Kosong") diabaikan. */
export const bacaStatus = (v: string | null): StatusArsip | null => (STATUS_ARSIP.includes(v as StatusArsip) ? (v as StatusArsip) : null);
/** ?banding=AR-04,AR-05 -> maksimal dua id_arsip unik berpola AR-nn. */
export const bacaBanding = (v: string | null) => [...new Set((v ?? "").split(",").filter((x) => /^AR-\d{1,6}$/.test(x)))].slice(0, 2);

export function daftarArsip(d: DataRuang, kategori: Kategori | null, status: StatusArsip | null, now = new Date()) {
  const kat = (p: Posisi) => !kategori || p.slot.kategori === kategori;
  const arsip = d.posisi.filter((p) => p.status !== "Kosong" && kat(p));
  return {
    arsip: arsip.filter((p) => !status || p.status === status),
    // slot kosong dipisah dan tidak pernah masuk antrean pemeriksaan
    kosong: d.kosong.filter(kat),
    antrean: d.antrean
      .filter((a) => !kategori || a.slot.kategori === kategori)
      .map((a) => ({ ...a, hari: Math.floor((now.getTime() - new Date(a.v.waktu_ubah).getTime()) / 86_400_000) })),
    tinjau: d.tinjau.filter(kat),
  };
}

/** Durasi pengajuan -> keputusan. Keputusan lebih awal dari pengajuan = anomali, jam tidak dihitung. */
export function durasiVersi(r: VersiRow): { jam: number | null; anomali: boolean } {
  if (!r.cek) return { jam: null, anomali: false };
  const jam = (new Date(r.cek.waktu_putus).getTime() - new Date(r.v.waktu_ubah).getTime()) / 3_600_000;
  return jam < 0 ? { jam: null, anomali: true } : { jam, anomali: false };
}

export const statusVersi = (r: VersiRow): Status => r.cek?.keputusan ?? "Menunggu";
export const teksElemen = (n: number | null | undefined) => (n == null ? "tidak tercatat" : String(n));
