import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import type { User } from "firebase/auth";
import { potongBerkas, rakitBerkas, type BagianBerkas, type MimeBerkas } from "@/controllers/berkasController";
import { db } from "@/lib/firebase";
import { watchRuangCol } from "./db";
import type { Berkas } from "./types";

export interface BerkasBaru {
  nama: string;
  mime: MimeBerkas;
  bytes: Uint8Array;
}

export const watchBerkas = (r: string, cb: (x: Berkas[]) => void) => watchRuangCol("berkas", r, cb);

const refBagian = (id: string, n: number) => doc(db, "berkas", id, "bagian", String(n));
const BATAS_MS = 120_000;

/** Firestore menunggu tanpa batas saat luring; beri batas supaya formulir tidak macet. */
function denganBatas<T>(p: Promise<T>) {
  let t: ReturnType<typeof setTimeout>;
  const habis = new Promise<never>((_, tolak) => {
    t = setTimeout(() => tolak(new Error("Unggahan terhenti. Periksa koneksi lalu coba lagi.")), BATAS_MS);
  });
  return Promise.race([p, habis]).finally(() => clearTimeout(t));
}

/**
 * Tulis potongan saja; metadata berkas/{id} ditulis pemanggil paling akhir.
 * Tab yang ditutup di tengah unggahan meninggalkan potongan tanpa metadata: tidak terlihat siapa pun, tetapi memakai kuota.
 */
export async function unggahBagian(id_ruang: string, bytes: Uint8Array, kemajuan: (persen: number) => void) {
  const id = crypto.randomUUID();
  const bagian = potongBerkas(bytes);
  kemajuan(0);
  try {
    for (const [n, data] of bagian.entries()) {
      await denganBatas(setDoc(refBagian(id, n), { id_ruang, n, data } satisfies BagianBerkas));
      kemajuan((100 * (n + 1)) / bagian.length);
    }
  } catch (e) {
    hapusBagian(id, bagian.length);
    throw e;
  }
  return { id, jumlah: bagian.length };
}

/** Tidak ditunggu: saat luring, penghapusan diantrekan SDK dan terkirim begitu tersambung lagi. */
export function hapusBagian(id: string, jumlah: number) {
  for (let n = 0; n < jumlah; n++) deleteDoc(refBagian(id, n)).catch(() => {});
}

export async function ambilAsli(id: string, id_ruang: string) {
  const m = (await getDoc(doc(db, "berkas", id))).data() as Berkas | undefined;
  if (!m) throw new Error("Berkas tidak ditemukan.");
  const b = await getDocs(query(collection(db, "berkas", id, "bagian"), where("id_ruang", "==", id_ruang)));
  return new Blob([rakitBerkas(m, b.docs.map((d) => d.data() as BagianBerkas))], { type: m.mime });
}

/** Salinan ber-watermark dari server. `pratinjau` hanya membedakan catatan audit (Membuka / Mengunduh). */
export async function ambilSalinan(user: User, id: string, pratinjau = false, jenis: "berkas" | "resep" = "berkas") {
  const r = await fetch(`/api/${jenis}/${id}/unduh${pratinjau ? "?pratinjau=1" : ""}`, { headers: { authorization: `Bearer ${await user.getIdToken()}` } });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.pesan ?? "Berkas gagal diambil. Coba lagi.");
  return { blob: await r.blob(), nama: r.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "salinan.pdf" };
}

export const catatBuka = async (user: User, id_arsip: string) =>
  fetch(`/api/arsip/${id_arsip}/buka`, { method: "POST", headers: { authorization: `Bearer ${await user.getIdToken()}` } }).catch(() => {});
