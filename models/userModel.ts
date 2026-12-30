import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, getAuth, sendPasswordResetEmail, signOut } from "firebase/auth";
import { doc, setDoc, where, writeBatch } from "firebase/firestore";
import { auth, db, firebaseConfig } from "@/lib/firebase";
import { nowIso, watchCol, watchDoc } from "./db";
import { catatAudit } from "./auditModel";
import type { Akses, Gabung, UserDoc } from "./types";

export const watchUser = (uid: string, cb: (u: UserDoc | null) => void) => watchDoc<UserDoc>(`users/${uid}`, cb);
export const watchUsersRuang = (r: string, cb: (u: UserDoc[]) => void) => watchCol<UserDoc>("users", cb, where("id_ruang", "==", r));

export const AKSES_ANGGOTA: Akses = { Silsilah: true, Dokumen: true, Aset: true, Kenangan: true, NilaiAset: false };

export async function ubahUser(oleh: UserDoc, target: UserDoc, data: Partial<Pick<UserDoc, "akses" | "status">>, catat: string) {
  const b = writeBatch(db);
  b.update(doc(db, "users", target.uid), data);
  catatAudit(b, oleh, "akses", catat, target.email, "Akses");
  await b.commit();
}

/**
 * Buat akun Anggota tanpa mengeluarkan sesi Kepala: pakai instance Firebase kedua,
 * lalu kirim email "atur kata sandi" (email reset asli) ke pengguna baru.
 */
export async function undangPengguna(
  oleh: UserDoc,
  data: { nama: string; email: string; id_ruang: string; keterangan?: string },
) {
  const temp = initializeApp(firebaseConfig, `undang-${Date.now()}`);
  try {
    const tAuth = getAuth(temp);
    if (process.env.NEXT_PUBLIC_USE_EMULATOR === "1") connectAuthEmulator(tAuth, "http://127.0.0.1:9099", { disableWarnings: true });
    const sandiAcak = crypto.randomUUID() + "Aa1!";
    const cred = await createUserWithEmailAndPassword(tAuth, data.email, sandiAcak);
    const u: UserDoc = {
      uid: cred.user.uid,
      nama: data.nama,
      email: data.email,
      role: "anggota",
      id_ruang: data.id_ruang,
      keterangan: data.keterangan ?? "",
      status: "Aktif",
      akses: AKSES_ANGGOTA,
    };
    const b = writeBatch(db);
    b.set(doc(db, "users", u.uid), u);
    catatAudit(b, oleh, "role", "Tambah pengguna", data.email, u.role);
    await b.commit().catch(async (e) => {
      await deleteUser(cred.user).catch(() => {}); // supaya email ini bisa diundang lagi
      throw e;
    });
    await signOut(tAuth);
    await sendPasswordResetEmail(auth, data.email);
    return u;
  } finally {
    await deleteApp(temp);
  }
}


/** ID ruang diturunkan dari uid supaya rules bisa memastikan Kepala hanya membuat ruangnya sendiri. */
const ruangUntuk = (uid: string) => `R-${uid.slice(0, 6).toUpperCase()}`;

export async function buatProfilKepala(uid: string, nama: string, email: string) {
  const u: UserDoc = { uid, nama, email, role: "kepala", id_ruang: ruangUntuk(uid), keterangan: "Kepala Keluarga", status: "Aktif" };
  await setDoc(doc(db, "users", uid), u);
  return u;
}

/** Permintaan bergabung baru dikirim dari /menunggu, setelah emailnya terverifikasi. */
export async function buatProfilAnggota(uid: string, nama: string, email: string, email_kepala: string, keterangan: string) {
  const u: UserDoc = { uid, nama, email, role: "anggota", id_ruang: null, keterangan, status: "Menunggu", email_kepala: email_kepala.trim().toLowerCase() };
  await setDoc(doc(db, "users", uid), u);
  return u;
}

/** Kirim (ulang) permintaan bergabung. Tidak pernah memberi tahu apakah email Kepala terdaftar. */
export const kirimGabung = (u: UserDoc, email_kepala: string) =>
  setDoc(doc(db, "gabung", u.uid), {
    uid: u.uid,
    nama: u.nama,
    email: u.email.toLowerCase(),
    email_kepala: email_kepala.trim().toLowerCase(),
    keterangan: u.keterangan ?? "",
    status: "Diproses",
    dikirim: nowIso(),
  } satisfies Gabung);

export const watchGabungSaya = (uid: string, cb: (g: Gabung | null) => void) => watchDoc<Gabung>(`gabung/${uid}`, cb);
export const watchGabungMasuk = (email: string, cb: (g: Gabung[]) => void) =>
  watchCol<Gabung>("gabung", cb, where("email_kepala", "==", email.toLowerCase()), where("status", "==", "Diproses"));

export async function putuskanGabung(kepala: UserDoc, g: Gabung, setuju: boolean) {
  const b = writeBatch(db);
  if (setuju) b.update(doc(db, "users", g.uid), { id_ruang: kepala.id_ruang, status: "Aktif", akses: AKSES_ANGGOTA });
  b.update(doc(db, "gabung", g.uid), { status: setuju ? "Disetujui" : "Ditolak", diputus: nowIso() });
  catatAudit(b, kepala, "role", setuju ? "Setujui anggota" : "Tolak anggota", g.email, setuju ? "Aktif" : "Ditolak");
  await b.commit();
}
