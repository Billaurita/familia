import {
  browserLocalPersistence,
  deleteUser,
  getAdditionalUserInfo,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  browserSessionPersistence,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
  type UserCredential,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { PESAN_DITOLAK } from "@/lib/aksesBI";
import { auth, db } from "@/lib/firebase";
import type { RoleAplikasi, UserDoc } from "@/models/types";
import { buatProfilAnggota, buatProfilKepala } from "@/models/userModel";

const PESAN: Record<string, string> = {
  "auth/invalid-credential": "Email atau kata sandi salah.",
  "auth/invalid-email": "Format email tidak valid.",
  "auth/user-not-found": "Email tidak terdaftar.",
  "auth/wrong-password": "Email atau kata sandi salah.",
  "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
  "auth/popup-closed-by-user": "Jendela Google ditutup sebelum selesai.",
  "auth/email-already-in-use": "Email ini sudah terdaftar.",
  "auth/network-request-failed": "Tidak ada koneksi ke server.",
  "auth/weak-password": "Kata sandi minimal 6 karakter.",
};
export const pesanError = (e: unknown) =>
  PESAN[(e as { code?: string })?.code ?? ""] ?? (e as Error)?.message ?? "Terjadi kesalahan.";

const LABEL: Record<RoleAplikasi, string> = { kepala: "Kepala Keluarga", anggota: "Anggota" };

/** Ditanyakan ke server: masuk lewat Google, email ada di daftar izin, dan akunnya akun BI aktif. */
export async function periksaAksesBI(user: User) {
  const r = await fetch("/api/bi-akses", { headers: { authorization: `Bearer ${await user.getIdToken()}` } });
  if (!r.ok && r.status !== 403) throw new Error("Server belum bisa memeriksa izin dashboard BI. Coba lagi sebentar lagi.");
  return r.ok;
}

/** Login yang gagal diperiksa tidak meninggalkan apa pun: sesinya ditutup, dan akun Google yang baru terbentuk oleh login ini dihapus. */
async function periksaMasuk<T>(c: UserCredential, periksa: (user: User) => Promise<T>) {
  try {
    return await periksa(c.user);
  } catch (e) {
    if (getAdditionalUserInfo(c)?.isNewUser) await deleteUser(c.user).catch(() => {});
    await signOut(auth);
    throw e;
  }
}

async function cekRole(user: User, role: RoleAplikasi): Promise<UserDoc> {
  const snap = await getDoc(doc(db, "users", user.uid));
  const u = snap.data() as UserDoc | undefined;
  if (!u || u.status === "Nonaktif") throw new Error(u ? "Akun ini dinonaktifkan." : "Akun belum terdaftar. Silakan daftar terlebih dahulu.");
  if (u.role !== role)
    throw new Error(u.role === "superrole" ? "Akun ini bukan akun aplikasi keluarga." : `Akun ini terdaftar sebagai ${LABEL[u.role]}. Pilih tab "${LABEL[u.role]}".`);
  return u;
}

export async function masuk(email: string, sandi: string, role: RoleAplikasi, ingat: boolean) {
  await setPersistence(auth, ingat ? browserLocalPersistence : browserSessionPersistence);
  const c = await signInWithEmailAndPassword(auth, email.trim(), sandi);
  return periksaMasuk(c, (user) => cekRole(user, role));
}

export async function masukGoogle(role: RoleAplikasi) {
  const c = await signInWithPopup(auth, new GoogleAuthProvider());
  return periksaMasuk(c, (user) => cekRole(user, role));
}

/** Pintu masuk dashboard BI (/admin/masuk): Google + daftar email izin + akun BI buatan `pnpm seed`. */
export async function masukBI() {
  const c = await signInWithPopup(auth, new GoogleAuthProvider());
  await periksaMasuk(c, async (user) => {
    if (!(await periksaAksesBI(user))) throw new Error(PESAN_DITOLAK);
  });
}

export const kirimResetSandi = (email: string) => sendPasswordResetEmail(auth, email.trim());

export interface DataDaftar {
  role: RoleAplikasi;
  nama: string;
  email: string;
  sandi: string;
  email_kepala: string;
  keterangan: string;
}

/** Akun baru, atau akun tanpa profil sisa pendaftaran yang terputus (dibuka dengan kata sandi yang sama). */
async function akunBaru(email: string, sandi: string): Promise<User> {
  try {
    return (await createUserWithEmailAndPassword(auth, email, sandi)).user;
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/email-already-in-use") throw e;
    const c = await signInWithEmailAndPassword(auth, email, sandi).catch(() => null);
    if (c && !(await getDoc(doc(db, "users", c.user.uid))).exists()) return c.user;
    await signOut(auth);
    throw e;
  }
}

/** Daftar mandiri: Kepala langsung punya ruang baru; Anggota memverifikasi email lalu menunggu persetujuan Kepala. */
export async function daftar(d: DataDaftar) {
  const email = d.email.trim();
  if (d.role === "anggota" && d.email_kepala.trim().toLowerCase() === email.toLowerCase())
    throw new Error("Email Kepala Keluarga harus berbeda dengan email kamu.");
  const user = await akunBaru(email, d.sandi);
  try {
    const u =
      d.role === "kepala"
        ? await buatProfilKepala(user.uid, d.nama.trim(), user.email!)
        : await buatProfilAnggota(user.uid, d.nama.trim(), user.email!, d.email_kepala, d.keterangan.trim());
    updateProfile(user, { displayName: u.nama }).catch(() => {});
    sendEmailVerification(user).catch(() => {}); // Anggota bisa mengirim ulang dari /menunggu
    return u;
  } catch (e) {
    await deleteUser(user).catch(() => signOut(auth)); // supaya emailnya bisa dipakai mendaftar lagi
    throw e;
  }
}

export const kirimVerifikasi = (user: User) => sendEmailVerification(user);

/** Ambil status verifikasi terbaru. Tokennya ikut diperbarui, karena firestore.rules membaca status dari token. */
export async function emailTerverifikasi(user: User) {
  await user.reload();
  if (user.emailVerified) await user.getIdToken(true);
  return user.emailVerified;
}

/** Draf formulir ikut dihapus supaya tidak tertinggal di perangkat bersama. */
export function keluar() {
  for (const k of Object.keys(localStorage)) if (k.startsWith("draft-")) localStorage.removeItem(k);
  return signOut(auth);
}
