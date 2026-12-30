// firebase-admin untuk route server dan scripts/seed.mjs. Jangan diimpor dari komponen klien.
import { applicationDefault, cert, getApp, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";

/** FIREBASE_SERVICE_ACCOUNT (isi JSON, untuk Vercel) lebih dulu; tanpa itu file di GOOGLE_APPLICATION_CREDENTIALS. */
function kredensial() {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!json) return applicationDefault();
  let akun: ServiceAccount;
  try {
    akun = JSON.parse(json);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT bukan JSON yang valid"); // pesan asli JSON.parse bisa memuat potongan isinya
  }
  return cert(akun);
}

export function adminApp() {
  if (getApps().length) return getApp();
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  return initializeApp(process.env.FIRESTORE_EMULATOR_HOST ? { projectId } : { credential: kredensial(), projectId });
}
