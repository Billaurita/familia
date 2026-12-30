// Susun resep menjadi PDF teks A4 (pdf-lib). Watermark ditempel sesudahnya oleh beriWatermark, sama seperti berkas lain.
import { degrees, PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import type { Resep } from "../models/types.ts";
import type { MimeBerkas } from "./berkasController.ts";
import { amankan, putaranJpeg, sematkanGambar } from "./watermark.ts";

const [LEBAR, TINGGI, TEPI] = [595, 842, 56];
const ISI = LEBAR - 2 * TEPI;

/** Bungkus per kata; kata yang lebih panjang dari baris dipotong per huruf. */
function bungkus(teks: string, font: PDFFont, size: number, lebar: number) {
  const muat = (t: string) => font.widthOfTextAtSize(t, size) <= lebar;
  const hasil: string[] = [];
  let baris = "";
  for (let kata of amankan(teks, font).split(" ").filter(Boolean)) {
    if (muat(baris ? `${baris} ${kata}` : kata)) {
      baris = baris ? `${baris} ${kata}` : kata;
      continue;
    }
    if (baris) hasil.push(baris);
    while (!muat(kata)) {
      let n = kata.length - 1;
      while (n > 1 && !muat(kata.slice(0, n))) n--;
      hasil.push(kata.slice(0, n));
      kata = kata.slice(n);
    }
    baris = kata;
  }
  return baris ? [...hasil, baris] : hasil;
}

export async function susunPdfResep(r: Resep, foto?: { bytes: Uint8Array; mime: MimeBerkas }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const [biasa, tebal] = [await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold)];
  let hal = pdf.addPage([LEBAR, TINGGI]);
  let y = TINGGI - TEPI;
  const sediakan = (t: number) => {
    if (y - t >= TEPI) return;
    hal = pdf.addPage([LEBAR, TINGGI]);
    y = TINGGI - TEPI;
  };
  const tulis = (teks: string, o: { size?: number; font?: PDFFont; awalan?: string } = {}) => {
    const { size = 11, font = biasa, awalan = "" } = o;
    const x = TEPI + (awalan ? 22 : 0);
    bungkus(teks, font, size, ISI - (x - TEPI)).forEach((b, i) => {
      sediakan(size * 1.45);
      y -= size * 1.45;
      if (awalan && i === 0) hal.drawText(awalan, { x: TEPI, y, size, font });
      hal.drawText(b, { x, y, size, font, color: rgb(0.13, 0.15, 0.2) });
    });
  };
  const judul = (teks: string) => {
    sediakan(60); // judul bagian tidak tertinggal sendirian di dasar halaman
    y -= 14;
    tulis(teks, { size: 14, font: tebal });
    y -= 4;
  };

  tulis(r.nama, { size: 24, font: tebal });
  y -= 4;
  tulis([r.dari && `Dari: ${r.dari}`, r.asal && `Asal: ${r.asal}`, r.durasi, r.porsi, r.rasa].filter(Boolean).join(", "));

  if (foto) {
    const img = await sematkanGambar(pdf, foto.bytes, foto.mime);
    const putar = foto.mime === "image/jpeg" ? putaranJpeg(foto.bytes) : 0; // searah jarum jam
    const rebah = putar % 180 !== 0;
    const s = Math.min(ISI / (rebah ? img.height : img.width), 240 / (rebah ? img.width : img.height));
    const [w, h] = [img.width * s, img.height * s];
    sediakan((rebah ? w : h) + 16);
    y -= (rebah ? w : h) + 16;
    // drawImage memutar di sudut kiri bawah gambar, jadi titiknya digeser supaya hasilnya tetap mulai di (TEPI, y)
    const [dx, dy] = { 0: [0, 0], 90: [0, w], 180: [w, h], 270: [h, 0] }[putar];
    hal.drawImage(img, { x: TEPI + dx, y: y + dy, width: w, height: h, rotate: degrees(-putar) });
  }

  judul("Bahan");
  for (const b of r.bahan) tulis(b, { awalan: "-" });
  judul("Langkah");
  r.langkah.forEach((l, i) => tulis(l, { awalan: `${i + 1}.` }));
  if (r.pesan) {
    judul("Pesan keluarga");
    tulis(r.pesan);
  }
  return pdf.save();
}
