// Sekali jalan: lengkapi arsip yang disimpan sebelum kategori dan visibilitas dicatat di arsip. Tanpa ini Anggota tidak bisa melihatnya.
// Versi terbaru mempertahankan pilihan dibagikannya; versi lama ditutup untuk Anggota. Aman dijalankan ulang.
// Jalankan: pnpm lengkapi-arsip
import { getFirestore } from "firebase-admin/firestore";
import { adminApp } from "../lib/firebaseAdmin.ts";
import { slotById } from "../models/slotAplikasi.ts";

const db = getFirestore(adminApp());
const METADATA = ["judul", "anggota_terkait", "lokasi", "pemegang", "tanggal_dokumen", "bentuk", "catatan"];
const semua = async (col) => (await db.collection(col).get()).docs;
const [arsip, pengajuan, asuransi, berkas] = await Promise.all(["arsip", "pengajuan", "asuransi", "berkas"].map(semua));
const punya = { asuransi: new Set(asuransi.map((d) => d.id)), berkas: new Set(berkas.map((d) => d.id)) };

let n = 0;
for (const a of arsip) {
  const { id_arsip, id_ruang, id_slot } = a.data();
  const metadata = Object.fromEntries(Object.entries(a.data()).filter(([k]) => METADATA.includes(k)));
  const kategori = slotById(id_slot)?.kategori;
  const versi = pengajuan
    .filter((d) => d.data().id_arsip === id_arsip && d.data().id_ruang === id_ruang)
    .sort((x, y) => y.data().versi_ke - x.data().versi_ke || y.data().waktu_ubah.localeCompare(x.data().waktu_ubah));
  if (!kategori || !versi.length) continue;
  const terbaru = versi[0].data();
  const visibilitas = terbaru.visibilitas ?? "Dibagikan";
  const b = db.batch();
  b.update(a.ref, { kategori, visibilitas, id_versi: versi[0].id });
  const berkasDiatur = new Set();
  versi.forEach((v, i) => {
    const vis = i ? "Hanya Kepala" : visibilitas;
    b.update(v.ref, { kategori, visibilitas: vis, ...(!i && !terbaru.metadata && { metadata }) });
    if (punya.asuransi.has(v.id)) b.update(db.doc(`asuransi/${v.id}`), { visibilitas: vis });
    const f = v.data().id_berkas;
    if (f && punya.berkas.has(f) && !berkasDiatur.has(f)) b.update(db.doc(`berkas/${f}`), { kategori, visibilitas: vis });
    berkasDiatur.add(f);
  });
  await b.commit();
  n++;
}
console.log(`Project ${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}: ${n} arsip dilengkapi.`);
process.exit(0);
