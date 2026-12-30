import { KATEGORI } from "../models/slots.ts";
import { SLOT_APLIKASI } from "../models/slotAplikasi.ts";
import type { Akses, Arsip, Kategori, Pengajuan, Visibilitas } from "../models/types.ts";
import { hitungRuang, type DataRuang, type Posisi, type VersiRow } from "./ruangController.ts";

export interface DokAnggota {
  p: Posisi;
  versi: VersiRow; // versi terakhir
}

/** Data lama tanpa kolom visibilitas dianggap Dibagikan. */
export const dibagikan = (x: { visibilitas?: Visibilitas }) => (x.visibilitas ?? "Dibagikan") === "Dibagikan";

/** Hitungan arsip aplikasi keluarga: katalog slot aplikasi, tanpa alur pemeriksaan milik dataset BI. */
export const hitungArsip = (arsip: Arsip[], pengajuan: Pengajuan[], now = new Date()) => hitungRuang(arsip, pengajuan, null, now, SLOT_APLIKASI);

/** Arsip yang boleh dilihat anggota: kategori diizinkan + versi terakhirnya dibagikan. Dipakai juga route unduh. */
export function dokumenAnggota(data: DataRuang, akses: Akses): DokAnggota[] {
  return data.posisi.flatMap((p) => (akses[p.slot.kategori] && p.terkini && dibagikan(p.terkini.v) ? [{ p, versi: p.terkini }] : []));
}

export const kategoriDiizinkan = (akses: Akses): Kategori[] => KATEGORI.filter((k) => akses[k]);
