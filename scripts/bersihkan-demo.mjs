// Hapus salinan dataset simulasi (keluarga demo R-DEMO) yang dulu ditulis `pnpm seed` ke aplikasi keluarga. Data BI (stats/*, bi_*) dan akun tidak disentuh.
// pnpm bersihkan-demo          = hanya menampilkan daftar
// pnpm bersihkan-demo --hapus  = menghapus permanen
import { readFileSync } from "node:fs";
import { getFirestore } from "firebase-admin/firestore";
import { adminApp } from "../lib/firebaseAdmin.ts";

const db = getFirestore(adminApp());
const { demo } = JSON.parse(readFileSync(new URL("../data/seed.json", import.meta.url), "utf8"));
const R = demo.ruang.id_ruang;
const semua = async (col) => (await db.collection(col).where("id_ruang", "==", R).get()).docs;
const [arsip, pengajuan, pemeriksaan, resep, aset, permintaan, audit] = await Promise.all(["arsip", "pengajuan", "pemeriksaan", "resep", "aset", "permintaan", "audit"].map(semua));

const idArsip = new Set(demo.arsip.map((a) => a.id_arsip));
const idVersi = new Set(demo.pengajuan.map((v) => v.id_versi));
// yang sudah kamu isi atau ubah sendiri tidak ikut dihapus
const dipakai = new Set(pengajuan.filter((d) => !idVersi.has(d.id)).map((d) => d.data().id_arsip));
const resepDiubah = new Set(audit.map((d) => d.data()).filter((l) => l.tipe === "resep").map((l) => l.objek));
const target = [
  ...arsip.filter((d) => idArsip.has(d.id) && !dipakai.has(d.id)),
  ...pengajuan.filter((d) => idVersi.has(d.id)),
  ...pemeriksaan.filter((d) => idVersi.has(d.id)),
  ...resep.filter((d) => ["rendang", "ayam-pop", "sambal", "soto", "bolu", "amplang"].includes(d.id) && !d.data().id_foto && !resepDiubah.has(d.data().nama)),
  ...aset.filter((d) => ["rumah", "tanah", "motor", "tabungan"].includes(d.id)),
  ...permintaan.filter((d) => d.id === "contoh-d05"),
];

console.log(`Project ${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}, ruang ${R}, ${target.length} dokumen contoh:`);
for (const d of target) console.log(`  ${d.ref.path}  ${d.data().judul ?? d.data().nama ?? ""}`);
if (dipakai.size) console.log(`Dipertahankan karena berisi versi yang kamu buat: ${[...dipakai].join(", ")}`);

if (!process.argv.includes("--hapus")) console.log("Belum ada yang dihapus. Untuk menghapus permanen: pnpm bersihkan-demo --hapus");
else {
  for (let i = 0; i < target.length; i += 400) {
    const b = db.batch();
    for (const d of target.slice(i, i + 400)) b.delete(d.ref);
    await b.commit();
  }
  console.log(`${target.length} dokumen dihapus.`);
}
process.exit(0);
