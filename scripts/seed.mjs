// Isi data dan akun dashboard BI dari data/seed.json (hasil scripts/prepare_data.py). Aplikasi keluarga tidak disentuh.
// Jalankan: pnpm seed   (membaca .env.local; lihat README)
import { readFileSync } from "node:fs";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { adminApp } from "../lib/firebaseAdmin.ts";

const env = process.env;
const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const emulator = !!env.FIRESTORE_EMULATOR_HOST;
if (!projectId) throw new Error("Isi dulu di .env.local: NEXT_PUBLIC_FIREBASE_PROJECT_ID");
const emailBI = (env.CHATBOT_BI_ALLOWED_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
if (!emailBI.length) console.warn("CHATBOT_BI_ALLOWED_EMAILS kosong: tidak ada akun BI yang dibuat.");

const db = getFirestore(adminApp());
const auth = getAuth(adminApp());
const seed = JSON.parse(readFileSync(new URL("../data/seed.json", import.meta.url), "utf8"));
const now = new Date().toISOString();

const cariAkun = (email) =>
  auth.getUserByEmail(email).catch((e) => {
    if (e.code === "auth/user-not-found") return null;
    throw e;
  });
const profil = async (u) => (u ? (await db.doc(`users/${u.uid}`).get()).data() : undefined);

/** Akun dashboard BI: hanya masuk lewat Google. Tanpa kata sandi (yang lama dilepas), email terverifikasi, tanpa ruang, tidak pernah dobel. */
async function akunBI(email) {
  let u = await cariAkun(email);
  const lama = await profil(u);
  if (lama && lama.role !== "superrole") {
    console.warn(`  PERINGATAN: ${email} sudah dipakai akun ${lama.role} di aplikasi, jadi tidak dijadikan akun BI. Akun itu tidak diubah.`);
    return false;
  }
  const nama = u?.displayName || "Pengguna BI";
  if (!u) u = await auth.createUser({ email, emailVerified: true, displayName: nama });
  else {
    const bersandi = u.providerData.some((p) => p.providerId === "password");
    if (bersandi) await auth.updateUser(u.uid, { providersToUnlink: ["password"] });
    // email ditulis ulang karena melepas provider "password" ikut menghapus email akun
    await auth.updateUser(u.uid, { email, emailVerified: true, displayName: nama });
  }
  await db.doc(`users/${u.uid}`).set({ uid: u.uid, nama, email, role: "superrole", id_ruang: null, status: "Aktif", keterangan: "" });
  return true;
}

async function tulis(col, rows, key) {
  for (let i = 0; i < rows.length; i += 400) {
    const b = db.batch();
    for (const r of rows.slice(i, i + 400)) b.set(db.doc(`${col}/${r[key]}`), r);
    await b.commit();
  }
  console.log(`  ${col}: ${rows.length}`);
}

console.log(`Seeding ${projectId}${emulator ? " (emulator)" : ""}…`);
let nBI = 0;
for (const e of emailBI) if (await akunBI(e)) nBI++;
console.log(`  akun BI (Google): ${nBI}`);

// ---- Data BI: seluruhnya dari dataset simulasi, terpisah dari koleksi aplikasi ----
await tulis("bi_arsip", seed.demo.arsip, "id_arsip");
await tulis("bi_pengajuan", seed.demo.pengajuan, "id_versi");
await tulis("bi_pemeriksaan", seed.demo.pemeriksaan, "id_versi"); // 1 keputusan per versi
// semua kunci selain "demo" = dokumen stats/* (termasuk waktu_<Kategori> bila prepare_data.py memecah stats/waktu)
const STATS = Object.keys(seed).filter((k) => k !== "demo");
if (!seed.model?.evaluasi) console.warn("  data/seed.json belum punya model.evaluasi: jalankan pnpm prepare-data dulu");
// waktu seed = penanda "Terakhir diperbarui" di Ringkasan Sistem; mode sumber dari prepare_data.py (seed lama: demo statis)
const isi = (k) => (k === "system" ? { ...seed[k], meta: { sumber: "demo", ...seed[k].meta, diperbarui: now } } : seed[k]);
for (const k of STATS) await db.doc(`stats/${k}`).set({ json: JSON.stringify(isi(k)) });
console.log(`  stats: ${STATS.join(", ")}`);

console.log("Selesai ✔");
process.exit(0);
