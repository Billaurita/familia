// Pembacaan berkas di server (firebase-admin, melewati firestore.rules: izinUnduh wajib dipanggil dulu).
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import type { BagianBerkas, SumberUnduh } from "@/controllers/berkasController";
import { saringLaju } from "@/controllers/laju";
import { adminApp } from "@/lib/firebaseAdmin";
import { profilServer } from "./biServer";
import type { Arsip, Audit, Berkas, Pengajuan, Resep } from "./types";

const db = () => getFirestore(adminApp());

export const sumberUnduh: SumberUnduh = {
  verifikasi: (t) => getAuth(adminApp()).verifyIdToken(t).catch(() => null),
  profil: profilServer,
  resep: async (id) => (await db().doc(`resep/${id}`).get()).data() as Resep | undefined,
  berkas: async (id) => (await db().doc(`berkas/${id}`).get()).data() as Berkas | undefined,
  arsip: async (id) => {
    const baris = async <T>(col: string, kunci: string, nilai: string) => (await db().collection(col).where(kunci, "==", nilai).get()).docs.map((d) => d.data() as T);
    const [arsip, pengajuan] = await Promise.all([baris<Arsip>("arsip", "id_arsip", id), baris<Pengajuan>("pengajuan", "id_arsip", id)]);
    return { arsip, pengajuan };
  },
};

export const bagianServer = async (id: string) => (await db().collection(`berkas/${id}/bagian`).get()).docs.map((d) => d.data() as BagianBerkas);

/** 20 per menit per pengguna, dihitung di Firestore supaya berlaku di semua instance server. */
export const lolosLajuUnduh = (uid: string) =>
  db().runTransaction(async (tx) => {
    const ref = db().doc(`laju_unduh/${uid}`);
    const l = saringLaju((await tx.get(ref)).data()?.waktu ?? [], Date.now());
    if (l.lolos) tx.set(ref, { waktu: l.catatan });
    return l.lolos;
  });

export const catatAuditServer = (a: Omit<Audit, "id"> & { id_berkas?: string }) => db().collection("audit").add(a);
