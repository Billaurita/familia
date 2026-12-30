import { collection, doc, type DocumentData, type DocumentReference } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { nowIso } from "./db";
import type { AuditTipe, UserDoc } from "./types";

/** Transaksi atau batch: catatan ikut berhasil atau gagal bersama perubahannya. */
interface Penulis {
  set(ref: DocumentReference, data: DocumentData): unknown;
}

export const catatAudit = (b: Penulis, u: UserDoc, tipe: AuditTipe, aktivitas: string, objek: string, hasil: string) =>
  b.set(doc(collection(db, "audit")), { waktu: nowIso(), uid: u.uid, nama: u.nama, id_ruang: u.id_ruang, tipe, aktivitas, objek, hasil });
