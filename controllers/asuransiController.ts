// Logika asuransi dan Keperluan Darurat (murni, tanpa Firebase). Dipakai halaman Kepala/Anggota dan selfcheck.
import { fmtAngka, hariIniWIB } from "../lib/format.ts";
import type { Akses, Asuransi, IsianAsuransi, JenisAsuransi, Keperluan, Visibilitas } from "../models/types.ts";
import type { DokAnggota } from "./anggotaController.ts";

export const JENIS_ASURANSI: JenisAsuransi[] = ["Kesehatan", "Jiwa", "Lainnya"];
export const KEPERLUAN: Keperluan[] = ["Sakit", "Meninggal dunia", "Umum"];
export const VISIBILITAS: Visibilitas[] = ["Dibagikan", "Hanya Kepala"];
const HARI_SEGERA = 60;
export const NILAI_DISEMBUNYIKAN = "Disembunyikan oleh Kepala Keluarga";

export function isianAwal(id_slot: string): IsianAsuransi {
  const [jenis, keperluan] = ({ D06: ["Kesehatan", "Sakit"], D07: ["Jiwa", "Meninggal dunia"] } as Record<string, [JenisAsuransi, Keperluan]>)[id_slot] ?? ["Lainnya", "Umum"];
  return { jenis, keperluan, penyedia: "", nomor: "", mulai: "", berakhir: "", penerima: "", kontak: "", nilai: null };
}

/** Polis jiwa bawaannya hanya untuk Kepala; berkas lain dibagikan. */
export const visibilitasAwal = (id_slot: string, jenis?: JenisAsuransi): Visibilitas => (id_slot === "D07" || jenis === "Jiwa" ? "Hanya Kepala" : "Dibagikan");

/** Hanya 4 karakter terakhir yang tersisa; nomor sependek itu disamarkan seluruhnya. */
export function samarkanNomor(nomor: string) {
  const n = nomor.replace(/[^\p{L}\p{N}]/gu, "");
  return n ? `••••${n.length > 4 ? ` ${n.slice(-4)}` : ""}` : "";
}

/** Pesan galat pertama, atau null. D08 berisi kontak, jadi nomor polis dan tanggalnya boleh kosong. */
export function galatAsuransi(id_slot: string, a: IsianAsuransi): string | null {
  if (!a.penyedia.trim()) return "Isi nama penyedia asuransi.";
  if (!a.kontak.trim()) return "Isi kontak klaim.";
  if (id_slot !== "D08" && !a.nomor.trim()) return "Isi nomor polis.";
  if (id_slot !== "D08" && !a.mulai) return "Isi tanggal mulai polis.";
  if (a.mulai && a.berakhir && a.berakhir < a.mulai) return "Tanggal berakhir tidak boleh sebelum tanggal mulai.";
  if (/\d/.test(a.penerima)) return "Penerima manfaat cukup nama perannya (mis. Istri), tanpa nomor identitas.";
  if (a.nilai !== null && (!Number.isSafeInteger(a.nilai) || a.nilai < 0)) return "Nilai pertanggungan tidak valid.";
  return null;
}

/** `berakhir` = YYYY-MM-DD, dihitung per hari WIB. Hari terakhir masih berlaku. */
export function statusPolis(berakhir: string, now = new Date()): { label: "Segera berakhir" | "Sudah berakhir" | "Berlaku"; sisa: number | null } {
  if (!berakhir) return { label: "Berlaku", sisa: null }; // mis. polis seumur hidup
  const sisa = Math.round((Date.parse(berakhir) - Date.parse(hariIniWIB(now))) / 86_400_000);
  return { label: sisa < 0 ? "Sudah berakhir" : sisa <= HARI_SEGERA ? "Segera berakhir" : "Berlaku", sisa };
}

export const fmtRupiah = (n: number | null | undefined) => (n == null ? "-" : `Rp ${fmtAngka(n, 0)}`);

/** akses null = Kepala. Nilainya sendiri juga dijaga firestore.rules (asuransi/{id}/rahasia/nilai). */
export const tampilNilai = (akses: Akses | null, nilai: number | null | undefined) => (akses && !akses.NilaiAset ? NILAI_DISEMBUNYIKAN : fmtRupiah(nilai));

export interface BarisDarurat {
  dok: DokAnggota;
  asuransi?: Asuransi;
}

/** Slot non-asuransi yang relevan saat darurat: kartu BPJS serta akta kematian/surat waris. */
const KEPERLUAN_SLOT: Record<string, Keperluan> = { D04: "Sakit", D05: "Meninggal dunia" };

/** Bagi dokumen Anggota (sudah disaring dokumenAnggota) ke dua keadaan darurat. "Umum" tampil di keduanya. */
export function susunDarurat(dok: DokAnggota[], asuransi: Asuransi[]) {
  const baris = dok.flatMap((d) => {
    const a = asuransi.find((x) => x.id_versi === d.versi.v.id_versi);
    const keperluan = a?.keperluan ?? KEPERLUAN_SLOT[d.p.slot.id_slot];
    return keperluan && (d.versi.v.id_berkas || a) ? [{ dok: d, asuransi: a, keperluan }] : [];
  });
  const untuk = (k: Keperluan): BarisDarurat[] => baris.filter((b) => b.keperluan === k || b.keperluan === "Umum");
  return { sakit: untuk("Sakit"), meninggal: untuk("Meninggal dunia") };
}
