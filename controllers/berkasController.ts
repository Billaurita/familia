// Berkas arsip (murni, tanpa Firebase): validasi unggahan, potong/rakit base64, dan keputusan akses unduh.
// Dipakai browser, server (app/api/berkas/[id]/unduh), dan selfcheck.
import type { Akses, Arsip, Berkas, Pengajuan, Resep, UserDoc } from "../models/types.ts";
import { dibagikan, dokumenAnggota, hitungArsip } from "./anggotaController.ts";

export type MimeBerkas = Berkas["mime"];
export const MAKS_BERKAS = 5 * 1024 * 1024;
export const MAKS_FOTO = 2 * 1024 * 1024;
/** 525.000 byte = 700.000 karakter base64, di bawah batas 700 KB per dokumen (Firestore: 1 MiB). */
const BYTE_PER_BAGIAN = 525_000;

const JENIS: { mime: MimeBerkas; ext: RegExp; awal: number[] }[] = [
  { mime: "application/pdf", ext: /\.pdf$/i, awal: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { mime: "image/jpeg", ext: /\.jpe?g$/i, awal: [0xff, 0xd8, 0xff] },
  { mime: "image/png", ext: /\.png$/i, awal: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

const mimeDariByte = (b: Uint8Array) => JENIS.find((j) => j.awal.every((x, i) => b[i] === x))?.mime ?? null;

/** Pesan galat, atau null bila ukurannya boleh. Dipakai sebelum berkas dibaca ke memori. */
export const galatUkuran = (n: number, maks = MAKS_BERKAS) => (n === 0 ? "Berkas kosong." : n > maks ? `Ukuran berkas maksimal ${maks / 1024 / 1024} MB.` : null);

/** Tipe ditentukan dari tanda byte awal; ekstensinya harus cocok. */
export function periksaBerkas(nama: string, b: Uint8Array): MimeBerkas {
  const g = galatUkuran(b.length);
  if (g) throw new Error(g);
  const mime = mimeDariByte(b);
  if (!mime) throw new Error("Hanya PDF, JPG, atau PNG. Isi berkas ini bukan salah satunya.");
  if (!JENIS.find((j) => j.mime === mime)!.ext.test(nama)) throw new Error("Ekstensi nama berkas tidak cocok dengan isinya.");
  return mime;
}

/** Foto resep: JPG/PNG saja, maksimal 2 MB. */
export function periksaFoto(nama: string, b: Uint8Array): MimeBerkas {
  const g = galatUkuran(b.length, MAKS_FOTO);
  if (g) throw new Error(g);
  const mime = periksaBerkas(nama, b);
  if (mime === "application/pdf") throw new Error("Foto resep hanya JPG atau PNG.");
  return mime;
}

export function potongBerkas(b: Uint8Array): string[] {
  const hasil: string[] = [];
  for (let i = 0; i < b.length; i += BYTE_PER_BAGIAN) {
    const p = b.subarray(i, i + BYTE_PER_BAGIAN);
    let s = "";
    for (let j = 0; j < p.length; j += 0x8000) s += String.fromCharCode(...p.subarray(j, j + 0x8000)); // bertahap: argumen fungsi terbatas
    hasil.push(btoa(s));
  }
  return hasil;
}

export interface BagianBerkas {
  id_ruang: string;
  n: number;
  data: string;
}

/** Rakit potongan (urutan bebas) dan pastikan lengkap serta sesuai metadata. */
export function rakitBerkas(m: Pick<Berkas, "id_ruang" | "jumlah_bagian" | "ukuran" | "mime">, bagian: BagianBerkas[]): Uint8Array<ArrayBuffer> {
  const urut = bagian.filter((x) => x.id_ruang === m.id_ruang).sort((a, b) => a.n - b.n);
  const rusak = new Error("Berkas tidak lengkap atau rusak.");
  if (urut.length !== m.jumlah_bagian || urut.some((x, i) => x.n !== i)) throw rusak;
  const isi = urut.map((x) => atob(x.data));
  if (m.ukuran > MAKS_BERKAS || isi.reduce((a, s) => a + s.length, 0) !== m.ukuran) throw rusak;
  const hasil = new Uint8Array(m.ukuran);
  let i = 0;
  for (const s of isi) for (let j = 0; j < s.length; j++) hasil[i++] = s.charCodeAt(j);
  if (mimeDariByte(hasil) !== m.mime) throw rusak;
  return hasil;
}

export const fmtUkuran = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;

/** Nama aman untuk header Content-Disposition: hanya huruf, angka, titik, strip, garis bawah, spasi. */
export const namaUnduhan = (nama: string) =>
  `${nama.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[^\w .-]+/g, "_").replace(/^[. ]+/, "").trim().slice(0, 80) || "berkas"} - salinan.pdf`;

export interface SumberUnduh {
  /** klaim token yang sudah diverifikasi, atau null bila tidak sah */
  verifikasi: (token: string) => Promise<{ uid: string; email?: string } | null>;
  profil: (uid: string) => Promise<UserDoc | undefined>;
  berkas: (id: string) => Promise<Berkas | undefined>;
  resep: (id: string) => Promise<Resep | undefined>;
  arsip: (id_arsip: string) => Promise<{ arsip: Arsip[]; pengajuan: Pengajuan[] }>;
}
type Tolak = { ok: false; status: 403 | 404; pesan: string };
type Izin = { ok: true; user: UserDoc; berkas: Berkas; label: string } | Tolak;
const TOLAK: Tolak = { ok: false, status: 403, pesan: "Kamu tidak punya akses ke berkas ini." };

/** Kepala atau Anggota Aktif yang tokennya sah; email diambil dari token. */
async function pengguna(authorization: string | null, s: SumberUnduh): Promise<UserDoc | null> {
  const token = authorization?.match(/^Bearer (\S+)$/)?.[1];
  const klaim = token ? await s.verifikasi(token) : null;
  const u = klaim && (await s.profil(klaim.uid));
  if (!u || u.status !== "Aktif" || !u.id_ruang || (u.role !== "kepala" && u.role !== "anggota")) return null;
  return { ...u, email: klaim!.email ?? u.email };
}

/**
 * Siapa yang boleh mengunduh: Kepala atau Anggota Aktif di ruang yang sama. Anggota mengikuti aturan halaman Dokumen
 * (dokumenAnggota): kategori diizinkan dan berkas itu milik versi terakhir yang dibagikan.
 */
export async function izinUnduh(authorization: string | null, id: string, s: SumberUnduh): Promise<Izin> {
  const u = await pengguna(authorization, s);
  if (!u) return TOLAK;
  const b = /^[\w-]{8,64}$/.test(id) ? await s.berkas(id) : undefined;
  if (!b) return { ok: false, status: 404, pesan: "Berkas tidak ditemukan." };
  if (b.id_ruang !== u.id_ruang || (u.role === "anggota" && !dibagikan(b))) return TOLAK;
  const d = await s.arsip(b.id_arsip);
  const data = hitungArsip(d.arsip.filter((a) => a.id_ruang === b.id_ruang), d.pengajuan);
  if (u.role === "anggota" && !dokumenAnggota(data, u.akses ?? ({} as Akses)).some((x) => x.versi.v.id_berkas === id)) return TOLAK;
  const a = d.arsip[0];
  return { ok: true, user: u, berkas: b, label: `${a?.judul || b.id_arsip || "Resep"} (${b.nama})` };
}

export async function izinBuka(authorization: string | null, id: string, s: SumberUnduh): Promise<{ ok: true; user: UserDoc; label: string } | Tolak> {
  const u = await pengguna(authorization, s);
  if (u?.role !== "anggota" || !/^[\w-]{1,64}$/.test(id)) return TOLAK;
  const d = await s.arsip(id);
  const data = hitungArsip(d.arsip.filter((a) => a.id_ruang === u.id_ruang), d.pengajuan);
  const dok = dokumenAnggota(data, u.akses ?? ({} as Akses))[0];
  return dok ? { ok: true, user: u, label: dok.p.arsip!.judul || dok.p.slot.nama } : TOLAK;
}

/** Resep sebagai PDF: Kepala, atau Anggota Aktif dengan akses Kenangan, di ruang yang sama. `foto` = metadata fotonya bila ada. */
export async function izinResep(authorization: string | null, id: string, s: SumberUnduh): Promise<{ ok: true; user: UserDoc; resep: Resep; foto?: Berkas } | Tolak> {
  const u = await pengguna(authorization, s);
  if (!u || (u.role === "anggota" && !u.akses?.Kenangan)) return TOLAK;
  const r = /^[\w-]{1,64}$/.test(id) ? await s.resep(id) : undefined;
  if (!r) return { ok: false, status: 404, pesan: "Resep tidak ditemukan." };
  if (r.id_ruang !== u.id_ruang) return TOLAK;
  const foto = r.id_foto ? await s.berkas(r.id_foto) : undefined;
  return { ok: true, user: u, resep: r, foto: foto?.id_resep === id && foto.id_ruang === r.id_ruang ? foto : undefined };
}
