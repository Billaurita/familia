// Tanya-jawab ukuran satu ruang tanpa LLM, dipakai Chatbot BI (chatBI.ts) untuk ruang contoh R-DEMO.
// Tidak pernah membaca isi dokumen; jawaban selalu dihitung dari metadata.
import type { Kategori } from "../models/types.ts";
import { filterKategori, type DataRuang } from "./ruangController.ts";

type Intent = "menunggu" | "disetujui" | "revisi" | "kosong" | "kelengkapan" | "tinjau" | "usia" | "total";
export interface Konteks {
  intent?: Intent;
  kategori?: Kategori | null;
}
interface Jawaban {
  teks: string;
  kueri?: string;
  tidakTersedia?: boolean;
  konteks: Konteks;
}

// Sinonim -> ukuran BI (urutan penting: frasa spesifik dulu)
const SINONIM: [Intent, RegExp][] = [
  ["kosong", /\b(kosong|belum (ada|terisi|diisi)|slot (yang )?(belum|kosong)|hilang|kurang)\b/],
  ["tinjau", /\b(ditinjau|tinjau|usang|perlu diperbarui|kedaluwarsa|basi|> ?90)\b/],
  ["usia", /\b(usia|umur|sejak|terakhir (di)?ubah|median usia)\b/],
  ["kelengkapan", /\b(persen|kelengkapan|lengkap|terisi|progres)\b/],
  ["menunggu", /\b(menunggu|pending|antre|antrean|belum diputus|belum diperiksa)\b/],
  ["revisi", /\b(revisi|ditolak|perbaiki|diperbaiki)\b/],
  ["disetujui", /\b(disetujui|setuju|approved|lolos|diterima)\b/],
  ["total", /\b(berapa (banyak )?arsip|jumlah arsip|total|semua arsip)\b/],
];
const TERLARANG = /\b(nilai|harga|rupiah|rp|nominal|uang|saldo|nik|nomor (kk|ktp)|isi (dokumen|arsip)|alamat|ruang lain|keluarga lain|r\d{4})\b/;
export const KAT: [Kategori, RegExp][] = [
  ["Silsilah", /silsilah|kakek|nenek|leluhur/],
  ["Dokumen", /dokumen|akta|ktp|kartu keluarga|bpjs/],
  ["Aset", /\baset\b|tanah|rumah|kendaraan|tabungan/],
  ["Kenangan", /kenangan|resep|foto|tradisi/],
];

const daftar = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} dan ${xs.at(-1)}`);

export function jawab(pertanyaan: string, data: DataRuang, ctx: Konteks, id_ruang: string): Jawaban {
  const q = pertanyaan.toLowerCase();
  if (TERLARANG.test(q))
    return {
      teks: "Maaf, data tidak tersedia. Nilai aset dan isi dokumen tidak pernah dibaca, hanya status, slot, dan waktu pembaruan.",
      tidakTersedia: true,
      konteks: ctx,
    };

  const intent = SINONIM.find(([, re]) => re.test(q))?.[0] ?? ctx.intent;
  const semua = /\b(semua kategori|semua|reset|hapus filter)\b/.test(q);
  const kategori = semua ? null : (KAT.find(([, re]) => re.test(q))?.[0] ?? ctx.kategori ?? null);
  const konteks = { intent, kategori };
  if (!intent)
    return {
      teks: "Maaf, datanya tidak tersedia untuk pertanyaan itu. Coba tanya jumlah arsip per status, slot kosong, persentase kelengkapan, atau usia pembaruan.",
      tidakTersedia: true,
      konteks: ctx,
    };

  const ps = filterKategori(data, kategori);
  const label = kategori ? `kategori ${kategori}` : `ruang ${id_ruang}`;
  const kode = (xs: typeof ps) => daftar(xs.map((p) => `${p.slot.id_slot} ${p.slot.nama}`));
  const kueri = `kueri agregat, ${intent}, ruang = ${id_ruang}${kategori ? `, kategori = ${kategori}` : ""}`;
  const byStatus = (s: string) => ps.filter((p) => p.status === s);
  let teks: string;

  switch (intent) {
    case "menunggu":
    case "disetujui":
    case "revisi": {
      const s = { menunggu: "Menunggu", disetujui: "Disetujui", revisi: "Revisi" }[intent];
      const xs = byStatus(s);
      teks = xs.length ? `Ada ${xs.length} arsip berstatus ${s} di ${label} (posisi terkini): ${kode(xs)}.` : `Tidak ada arsip berstatus ${s} di ${label}.`;
      break;
    }
    case "kosong": {
      const xs = byStatus("Kosong");
      teks = xs.length ? `${xs.length} slot masih kosong di ${label}: ${kode(xs)}.` : `Semua slot di ${label} sudah terisi.`;
      break;
    }
    case "kelengkapan": {
      const n = ps.filter((p) => p.status !== "Kosong").length;
      teks = `Kelengkapan ${label}: ${n} dari ${ps.length} slot terisi (${Math.round((100 * n) / ps.length)}%).`;
      break;
    }
    case "tinjau": {
      const xs = ps.filter((p) => (p.usia ?? 0) > 90);
      teks = xs.length
        ? `${xs.length} arsip di ${label} terakhir diperbarui lebih dari 90 hari lalu: ${daftar(xs.map((p) => `${p.slot.id_slot} (${p.usia} hari)`))}.`
        : `Tidak ada arsip di ${label} yang berusia lebih dari 90 hari.`;
      break;
    }
    case "usia": {
      const u = ps.filter((p) => p.usia !== undefined).map((p) => p.usia!).sort((a, b) => a - b);
      const med = u.length ? (u.length % 2 ? u[u.length >> 1] : (u[u.length / 2 - 1] + u[u.length / 2]) / 2) : 0;
      teks = u.length ? `Median usia pembaruan di ${label} adalah ${med} hari (dari ${u.length} arsip).` : `Belum ada arsip di ${label}.`;
      break;
    }
    case "total": {
      const n = ps.filter((p) => p.status !== "Kosong").length;
      teks = `${label[0].toUpperCase() + label.slice(1)} punya ${n} arsip dari ${ps.length} slot.`;
      break;
    }
  }
  return { teks, kueri, konteks };
}
