import { doc, getDoc, where, type Transaction } from "firebase/firestore";
import { samarkanNomor } from "@/controllers/asuransiController";
import { db } from "@/lib/firebase";
import { watchCol, watchRuangCol } from "./db";
import type { Asuransi, IsianAsuransi, Pengajuan, Visibilitas } from "./types";

// asuransi/{id_versi} memuat nomor yang sudah disamarkan. Nomor lengkap dan nilai pertanggungan ada di dokumen terpisah
// (rahasia/nomor, rahasia/nilai), karena firestore.rules tidak bisa menyembunyikan sebagian kolom.
const rahasia = (id_versi: string, x: "nomor" | "nilai") => doc(db, "asuransi", id_versi, "rahasia", x);

export const watchAsuransi = (r: string, cb: (x: Asuransi[]) => void) => watchRuangCol("asuransi", r, cb);
/** Untuk Anggota: hanya yang dibagikan (kueri tanpa saringan ini ditolak firestore.rules). */
export const watchAsuransiDibagikan = (r: string, cb: (x: Asuransi[]) => void) =>
  watchCol<Asuransi>("asuransi", cb, where("id_ruang", "==", r), where("visibilitas", "==", "Dibagikan"));

export function tulisAsuransi(tx: Transaction, v: Pengajuan, visibilitas: Visibilitas, isi: IsianAsuransi) {
  const { nomor, nilai, ...umum } = isi;
  const { id_versi, id_arsip, id_ruang } = v;
  tx.set(doc(db, "asuransi", id_versi), { ...umum, id_versi, id_arsip, id_ruang, visibilitas, nomor_samar: samarkanNomor(nomor) } satisfies Asuransi);
  tx.set(rahasia(id_versi, "nomor"), { id_ruang, nomor });
  tx.set(rahasia(id_versi, "nilai"), { id_ruang, nilai });
}

export const ambilAsuransi = async (id_versi: string) => (await getDoc(doc(db, "asuransi", id_versi))).data() as Asuransi | undefined;
export const ambilNilai = async (id_versi: string) => ((await getDoc(rahasia(id_versi, "nilai"))).data()?.nilai ?? null) as number | null;
/** Hanya Kepala. */
export const ambilNomor = async (id_versi: string) => ((await getDoc(rahasia(id_versi, "nomor"))).data()?.nomor ?? "") as string;
