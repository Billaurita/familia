import type { Kategori, Slot } from "./types";

// Dipakai statistik dan halaman BI: jangan diubah. Slot khusus aplikasi ada di slotAplikasi.ts.
// Tabel "Kebutuhan": 14 slot acuan yang sama untuk setiap ruang. Nama slot dari desain Figma.
export const SLOTS: Slot[] = [
  { id_slot: "S01", kategori: "Silsilah", urutan_slot: 1, nama: "Data Orang Tua" },
  { id_slot: "S02", kategori: "Silsilah", urutan_slot: 2, nama: "Data Saudara Kandung" },
  { id_slot: "S03", kategori: "Silsilah", urutan_slot: 3, nama: "Data Kakek-Nenek" },
  { id_slot: "S04", kategori: "Silsilah", urutan_slot: 4, nama: "Bagan Silsilah" },
  { id_slot: "D01", kategori: "Dokumen", urutan_slot: 1, nama: "Kartu Keluarga (indeks)" },
  { id_slot: "D02", kategori: "Dokumen", urutan_slot: 2, nama: "KTP Anggota Keluarga (indeks)" },
  { id_slot: "D03", kategori: "Dokumen", urutan_slot: 3, nama: "Akta Kelahiran (indeks)" },
  { id_slot: "D04", kategori: "Dokumen", urutan_slot: 4, nama: "Kartu BPJS (indeks)" },
  { id_slot: "D05", kategori: "Dokumen", urutan_slot: 5, nama: "Akta Kematian / Surat Waris" },
  { id_slot: "A01", kategori: "Aset", urutan_slot: 1, nama: "Catatan Tanah & Rumah" },
  { id_slot: "A02", kategori: "Aset", urutan_slot: 2, nama: "Catatan Kendaraan & Tabungan" },
  { id_slot: "K01", kategori: "Kenangan", urutan_slot: 1, nama: "Resep Keluarga" },
  { id_slot: "K02", kategori: "Kenangan", urutan_slot: 2, nama: "Foto & Cerita Keluarga" },
  { id_slot: "K03", kategori: "Kenangan", urutan_slot: 3, nama: "Tradisi & Acara Keluarga" },
];

export const KATEGORI: Kategori[] = ["Silsilah", "Dokumen", "Aset", "Kenangan"];
