// Pembacaan Firestore di server untuk Chatbot BI (firebase-admin, melewati firestore.rules: pemanggil wajib memeriksa akses dulu).
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { gabungWaktu } from "@/controllers/chatBI";
import type { SumberKonteks } from "@/controllers/konteksBI";
import { RUANG_DEMO } from "@/controllers/arsipBI";
import { hitungRuang } from "@/controllers/ruangController";
import { bolehBI } from "@/lib/aksesBI";
import { adminApp } from "@/lib/firebaseAdmin";
import type { StatsId } from "./statsTypes";
import type { Arsip, Pemeriksaan, Pengajuan, UserDoc } from "./types";

export const profilServer = async (uid: string) => (await getFirestore(adminApp()).doc(`users/${uid}`).get()).data() as UserDoc | undefined;

/** uid bila token sah, masuk lewat Google, email terverifikasi & diizinkan, dan profilnya superrole aktif; selain itu null. */
export async function periksaAkses(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return null;
  const k = await getAuth(adminApp()).verifyIdToken(token).catch(() => null);
  if (!k || !bolehBI({ email: k.email, email_verified: k.email_verified, provider: k.firebase.sign_in_provider })) return null;
  const u = await profilServer(k.uid);
  return u?.role === "superrole" && u.status === "Aktif" ? k.uid : null;
}

/** stats/* + bi_* (data simulasi R-DEMO); koleksi aplikasi tidak pernah dibaca. Kolom dipilih di kueri: judul, lokasi, nama orang, dan catatan bebas tidak pernah diambil. null = belum di-seed. */
export async function sumberBI(): Promise<SumberKonteks | null> {
  const db = getFirestore(adminApp());
  const kolom = async <T>(nama: string, ...k: (keyof T & string)[]) =>
    (await db.collection(nama).where("id_ruang", "==", RUANG_DEMO).select(...k).get()).docs.map((d) => d.data() as T);
  const [stats, arsip, pengajuan, cek] = await Promise.all([
    db.collection("stats").get(),
    kolom<Arsip>("bi_arsip", "id_arsip", "id_ruang", "id_slot"),
    kolom<Pengajuan>("bi_pengajuan", "id_versi", "id_arsip", "id_ruang", "versi_ke", "waktu_ubah", "jumlah_elemen"),
    kolom<Pemeriksaan>("bi_pemeriksaan", "id_cek", "id_versi", "id_ruang", "waktu_putus", "keputusan"),
  ]);
  const s = Object.fromEntries(stats.docs.map((d) => [d.id, JSON.parse(d.data().json)])) as Partial<Record<StatsId, never>>;
  if (!s.system || !s.slot || !s.waktu) return null;
  return {
    system: s.system,
    slot: s.slot,
    waktu: gabungWaktu(s.waktu, [s.waktu_Silsilah, s.waktu_Dokumen, s.waktu_Aset, s.waktu_Kenangan]),
    model: s.model ?? null,
    cluster: s.cluster ?? null,
    nlp: s.nlp ?? null,
    demo: hitungRuang(arsip, pengajuan, cek),
  };
}
