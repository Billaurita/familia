// Watermark PDF dengan pdf-lib. Server memakainya di route unduh; browser hanya memakai kePdf untuk menolak
// berkas yang tidak akan bisa diproses (PDF berkata sandi atau rusak) sebelum diunggah.
import { degrees, PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { fmtWaktu } from "../lib/format.ts";
import type { MimeBerkas } from "./berkasController.ts";

const A4_PANJANG = 842;
const MAKS_PIKSEL = 50_000_000; // PNG kecil bisa mengembang sangat besar saat dibuka

/** Putaran searah jarum jam dari EXIF Orientation (foto HP). Pencerminan diabaikan. */
export function putaranJpeg(b: Uint8Array): 0 | 90 | 180 | 270 {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    for (let i = 2; v.getUint8(i) === 0xff && v.getUint8(i + 1) !== 0xda; i += 2 + v.getUint16(i + 2)) {
      if (v.getUint8(i + 1) !== 0xe1 || v.getUint32(i + 4) !== 0x45786966) continue; // bukan APP1 "Exif"
      const t = i + 10;
      const le = v.getUint16(t) === 0x4949;
      const ifd = t + v.getUint32(t + 4, le);
      for (let k = 0; k < v.getUint16(ifd, le); k++) {
        const e = ifd + 2 + k * 12;
        if (v.getUint16(e, le) === 0x0112) return ({ 3: 180, 6: 90, 8: 270 } as const)[v.getUint16(e + 8, le)] ?? 0;
      }
    }
  } catch {
    // EXIF terpotong: anggap tidak diputar
  }
  return 0;
}

/** Melempar galat berisi pesan untuk pengguna. */
export async function sematkanGambar(pdf: PDFDocument, b: Uint8Array, mime: MimeBerkas) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (mime === "image/png" && b.length > 24 && v.getUint32(16) * v.getUint32(20) > MAKS_PIKSEL) throw new Error("Resolusi gambar terlalu besar (maksimal 50 megapiksel).");
  const img = await (mime === "image/png" ? pdf.embedPng(b) : pdf.embedJpg(b)).catch(() => null);
  if (!img) throw new Error("Gambar ini rusak dan tidak bisa dibuka.");
  return img;
}

/** PDF apa adanya; JPG/PNG menjadi PDF satu halaman. Melempar galat berisi pesan untuk pengguna. */
export async function kePdf(b: Uint8Array, mime: MimeBerkas): Promise<PDFDocument> {
  if (mime === "application/pdf") {
    try {
      const pdf = await PDFDocument.load(b, { updateMetadata: false });
      if (pdf.getPageCount()) return pdf; // pdf-lib baru gagal di sini untuk sebagian PDF rusak
    } catch {
      // pesan di bawah
    }
    throw new Error("PDF ini rusak atau memakai kata sandi, jadi tidak bisa diberi watermark.");
  }
  const pdf = await PDFDocument.create();
  const img = await sematkanGambar(pdf, b, mime);
  const { width, height } = img.scaleToFit(A4_PANJANG, A4_PANJANG);
  const hal = pdf.addPage([width, height]);
  hal.drawImage(img, { x: 0, y: 0, width, height });
  if (mime === "image/jpeg") hal.setRotation(degrees(putaranJpeg(b)));
  return pdf;
}

interface IsiWatermark {
  nama: string;
  email: string;
  id_ruang: string;
  waktu: string; // ISO
}

const barisWatermark = (w: IsiWatermark) => ["Familia - salinan terbatas", `${w.nama} (${w.email})`, `Ruang ${w.id_ruang}, ${fmtWaktu(w.waktu)} WIB`];

/** Font standar PDF hanya memuat karakter Latin; sisanya diganti supaya unduhan tidak gagal karena nama. */
export function amankan(teks: string, font: PDFFont) {
  const ada = new Set(font.getCharacterSet());
  return [...teks.replace(/\s/gu, " ")].map((c) => (ada.has(c.codePointAt(0)!) ? c : "?")).join("");
}

/** Teks diagonal berulang di setiap halaman. */
export async function beriWatermark(b: Uint8Array, mime: MimeBerkas, w: IsiWatermark): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await kePdf(b, mime);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const baris = barisWatermark(w).map((x) => amankan(x, font));
  for (const hal of pdf.getPages()) {
    const { x: x0, y: y0, width, height } = hal.getMediaBox(); // titik asal tidak selalu (0, 0)
    const size = Math.min(width, height) / 38; // mengikuti ukuran halaman, jadi jumlah ulangan tetap wajar
    const lebar = Math.max(...baris.map((t) => font.widthOfTextAtSize(t, size)));
    for (let y = y0 - height * 0.2, i = 0; y < y0 + height; y += size * 11, i++)
      for (let x = x0 - lebar * (i % 2 ? 0.9 : 0.3); x < x0 + width; x += lebar * 1.15)
        hal.drawText(baris.join("\n"), { x, y, size, lineHeight: size * 1.35, font, color: rgb(0.1, 0.3, 0.65), opacity: 0.28, rotate: degrees(30) });
  }
  return (await pdf.save()) as Uint8Array<ArrayBuffer>;
}
