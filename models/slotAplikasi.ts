import { SLOTS } from "./slots.ts";
import type { Slot } from "./types.ts";

/** Slot tambahan yang hanya ada di aplikasi keluarga, tidak ada di dataset BI. */
export const SLOT_ASURANSI: Slot[] = [
  { id_slot: "D06", kategori: "Dokumen", urutan_slot: 6, nama: "Polis Asuransi Kesehatan" },
  { id_slot: "D07", kategori: "Dokumen", urutan_slot: 7, nama: "Polis Asuransi Jiwa" },
  { id_slot: "D08", kategori: "Dokumen", urutan_slot: 8, nama: "Klaim & Kontak Penting Asuransi" },
];

/** Katalog slot halaman Kepala dan Anggota. Kode BI memakai SLOTS (14 slot), bukan daftar ini; dijaga selfcheck. */
export const SLOT_APLIKASI: Slot[] = [...SLOTS, ...SLOT_ASURANSI];

export const slotById = (id: string) => SLOT_APLIKASI.find((s) => s.id_slot === id);
export const slotAsuransi = (id: string) => SLOT_ASURANSI.some((s) => s.id_slot === id);
