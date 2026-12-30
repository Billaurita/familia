// Uji firestore.rules di emulator: daftar mandiri, berkas, dan pemisahan Superrole.
// `pnpm rulescheck` menyalakan emulatornya sendiri; `pnpm selfcheck` ikut menjalankannya bila emulator sudah menyala.
import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from "firebase/auth";
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";

import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminFirestore } from "firebase-admin/firestore";
import { adminApp } from "../lib/firebaseAdmin.ts";

// dipaksa ke emulator: data uji tidak boleh pernah tertulis ke project asli
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo-familia";
const admin = adminFirestore(adminApp());
await admin.doc("arsip/AR-UJI").set({ id_arsip: "AR-UJI", id_ruang: "R-UJI", id_slot: "S01" });

const t = Date.now();
async function klien(email) {
  const app = initializeApp({ apiKey: "demo-key", projectId: "demo-familia", authDomain: "x" }, email);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const c = await createUserWithEmailAndPassword(auth, email, "uji-lokal-123");
  return { app, db, uid: c.user.uid, email, user: c.user };
}
async function verifikasi(c) {
  await adminAuth(adminApp()).updateUser(c.uid, { emailVerified: true });
  await c.user.getIdToken(true);
}
const ditolak = (p) => assert.rejects(p, /permission|PERMISSION/i);

// 1. Kepala daftar sendiri: hanya boleh ruang R-<uid>
const k = await klien(`ayah${t}@familia.test`);
const R = `R-${k.uid.slice(0, 6).toUpperCase()}`;
await ditolak(setDoc(doc(k.db, "users", k.uid), { uid: k.uid, nama: "Ayah", email: k.email, role: "kepala", id_ruang: "R-UJI", status: "Aktif" }));
await ditolak(setDoc(doc(k.db, "users", k.uid), { uid: k.uid, nama: "Ayah", email: k.email, role: "superrole", id_ruang: null, status: "Aktif" }));
await setDoc(doc(k.db, "users", k.uid), { uid: k.uid, nama: "Ayah", email: k.email, role: "kepala", id_ruang: R, status: "Aktif" });
// tidak bisa membajak arsip keluarga lain
await ditolak(updateDoc(doc(k.db, "arsip", "AR-UJI"), { id_ruang: R }));
await ditolak(getDoc(doc(k.db, "arsip", "AR-UJI")));
await ditolak(setDoc(doc(k.db, "counters", "ids"), { arsip: 0 }));

// 2. Anggota daftar: status Menunggu, tidak bisa set ruang/akses sendiri
const a = await klien(`anak${t}@familia.test`);
const base = { uid: a.uid, nama: "Anak", email: a.email, role: "anggota", keterangan: "" };
await ditolak(setDoc(doc(a.db, "users", a.uid), { ...base, id_ruang: R, status: "Aktif" }));
await setDoc(doc(a.db, "users", a.uid), { ...base, id_ruang: null, status: "Menunggu" });
const minta = (x = {}) => setDoc(doc(a.db, "gabung", a.uid), { uid: a.uid, nama: "Anak", email: a.email, email_kepala: k.email, keterangan: "", status: "Diproses", dikirim: "x", ...x });
await ditolak(minta()); // email belum terverifikasi
await verifikasi(a);
for (const x of [{ email: "ibu@familia.test" }, { nama: "Ibu" }]) await ditolak(minta(x)); // identitas palsu
await minta();
await ditolak(updateDoc(doc(a.db, "gabung", a.uid), { status: "Disetujui" }));
await ditolak(updateDoc(doc(a.db, "users", a.uid), { status: "Aktif", id_ruang: R }));
await ditolak(getDoc(doc(a.db, "ruang", R)));

// 3. Kepala lain tidak bisa menyetujui; Kepala yang dituju bisa
const lain = await klien(`orang${t}@familia.test`);
const R2 = `R-${lain.uid.slice(0, 6).toUpperCase()}`;
await setDoc(doc(lain.db, "users", lain.uid), { uid: lain.uid, nama: "Lain", email: lain.email, role: "kepala", id_ruang: R2, status: "Aktif" });
await ditolak(getDoc(doc(lain.db, "gabung", a.uid)));
await ditolak(updateDoc(doc(lain.db, "users", a.uid), { id_ruang: R2, status: "Aktif" }));

const b = writeBatch(k.db);
b.update(doc(k.db, "users", a.uid), { id_ruang: R, status: "Aktif", akses: { Silsilah: true, Dokumen: true, Aset: true, Kenangan: true, NilaiAset: false } });
b.update(doc(k.db, "gabung", a.uid), { status: "Disetujui", diputus: "y" });
await b.commit();
assert.equal((await getDoc(doc(a.db, "users", a.uid))).data().status, "Aktif");
// setelah aktif, anggota tidak bisa mengirim ulang permintaan
await ditolak(updateDoc(doc(a.db, "gabung", a.uid), { status: "Diproses", email_kepala: lain.email }));

// 4. Berkas: potongan dulu, metadata paling akhir, lalu terkunci
const ID = `uji-${t}`;
const potong = (n, x = {}) => ({ id_ruang: R, n, data: "QUJD", ...x });
const meta = (x = {}) => ({ id_berkas: ID, id_ruang: R, id_arsip: "AR-99", id_versi: "V9", nama: "kk.pdf", mime: "application/pdf", ukuran: 6, jumlah_bagian: 2, diunggah_oleh: k.uid, waktu: "x", kategori: "Dokumen", visibilitas: "Dibagikan", ...x });
const refB = (c, n, id = ID) => doc(c.db, "berkas", id, "bagian", String(n));
const bagianRuang = (c) => getDocs(query(collection(c.db, "berkas", ID, "bagian"), where("id_ruang", "==", R)));
await setDoc(refB(k, 0), potong(0));
await setDoc(refB(k, 1), potong(1));
await setDoc(refB(k, 2), potong(2));
await deleteDoc(refB(k, 2)); // pembersihan unggahan gagal
await ditolak(setDoc(refB(k, 3), potong(3, { data: "A".repeat(700 * 1024 + 1) })));
await ditolak(setDoc(refB(a, 3), potong(3)));
await ditolak(setDoc(refB(lain, 3), potong(3)));
for (const x of [{ ukuran: 5 * 1024 * 1024 + 1 }, { mime: "text/html" }, { jumlah_bagian: 11 }, { diunggah_oleh: a.uid }, { id_ruang: R2 }, { rahasia: 1 }, { visibilitas: "Semua" }, { kategori: "Lain" }]) await ditolak(setDoc(doc(k.db, "berkas", ID), meta(x)));
await ditolak(setDoc(doc(a.db, "berkas", ID), meta({ diunggah_oleh: a.uid })));
await setDoc(doc(k.db, "berkas", ID), meta());
await ditolak(setDoc(refB(k, 4), potong(4)));
await ditolak(deleteDoc(refB(k, 0)));
await ditolak(updateDoc(doc(k.db, "berkas", ID), { nama: "lain.pdf" }));
await ditolak(deleteDoc(doc(k.db, "berkas", ID)));
assert.equal((await bagianRuang(k)).size, 2);
assert.equal((await getDoc(doc(a.db, "berkas", ID))).data().nama, "kk.pdf"); // Anggota: metadata saja
await ditolak(getDoc(refB(a, 0)));
await ditolak(bagianRuang(a));
await ditolak(getDoc(doc(lain.db, "berkas", ID)));
await ditolak(getDoc(refB(lain, 0)));
await ditolak(bagianRuang(lain));

// 4b. Visibilitas dan akses kategori. `atur` = Kepala mengubah akses Anggota.
const AKSES = { Silsilah: true, Dokumen: true, Aset: true, Kenangan: true, NilaiAset: false };
const atur = (x) => updateDoc(doc(k.db, "users", a.uid), { akses: { ...AKSES, ...x } });
const baca = (c, ...p) => getDoc(doc(c.db, ...p));
await atur({ Dokumen: false });
await ditolak(baca(a, "berkas", ID));
await atur({});
// 4a. Arsip dan versinya: Anggota hanya membaca yang dibagikan di kategori yang diizinkan
const AS = `${R}-D01`, VS = `VS-${t}`;
const ars = (x = {}) => ({ id_arsip: AS, id_ruang: R, id_slot: "D01", judul: "KK", kategori: "Dokumen", visibilitas: "Dibagikan", id_versi: VS, ...x });
const ver = (x = {}) => ({ id_versi: VS, id_arsip: AS, id_ruang: R, versi_ke: 1, waktu_ubah: "x", jumlah_elemen: 1, visibilitas: "Dibagikan", kategori: "Dokumen", ...x });
for (const x of [{ id_slot: "D02" }, { kategori: "Lain" }, { visibilitas: "Semua" }, { judul: "x".repeat(201) }]) await ditolak(setDoc(doc(k.db, "arsip", AS), ars(x)));
await ditolak(setDoc(doc(k.db, "arsip", "AR-BEBAS"), ars({ id_arsip: "AR-BEBAS" }))); // satu slot = satu id
for (const c of [a, lain]) await ditolak(setDoc(doc(c.db, "arsip", AS), ars()));
await setDoc(doc(k.db, "arsip", AS), ars());
await setDoc(doc(k.db, "pengajuan", VS), ver());
const daftarA = (c, col, ...s) => getDocs(query(collection(c.db, col), where("id_ruang", "==", R), ...s));
const saring = [where("visibilitas", "==", "Dibagikan"), where("kategori", "==", "Dokumen")];
for (const [col, id] of [["arsip", AS], ["pengajuan", VS]]) {
  assert.equal((await daftarA(a, col, ...saring)).size, 1);
  assert.ok((await baca(a, col, id)).exists());
  await ditolak(daftarA(a, col));
  await ditolak(daftarA(lain, col, ...saring));
  await atur({ Dokumen: false });
  await ditolak(baca(a, col, id));
  await ditolak(daftarA(a, col, ...saring));
  await atur({});
  await updateDoc(doc(k.db, col, id), { visibilitas: "Hanya Kepala" });
  await ditolak(baca(a, col, id));
  assert.equal((await daftarA(k, col)).size, 1);
}
await admin.doc(`arsip/lama-${t}`).set({ id_arsip: `lama-${t}`, id_ruang: R, id_slot: "D02" }); // sebelum lengkapi-arsip
await ditolak(baca(a, "arsip", `lama-${t}`));
await ditolak(updateDoc(doc(a.db, "berkas", ID), { visibilitas: "Hanya Kepala" }));
await ditolak(updateDoc(doc(lain.db, "berkas", ID), { visibilitas: "Hanya Kepala" }));
await ditolak(updateDoc(doc(k.db, "berkas", ID), { visibilitas: "Hanya Kepala", ukuran: 1 }));
await updateDoc(doc(k.db, "berkas", ID), { visibilitas: "Hanya Kepala" });
await ditolak(baca(a, "berkas", ID));
await ditolak(getDoc(refB(a, 0)));
await ditolak(getDocs(query(collection(a.db, "berkas"), where("id_ruang", "==", R))));
assert.ok((await baca(k, "berkas", ID)).exists());
assert.equal((await getDocs(query(collection(k.db, "berkas"), where("id_ruang", "==", R)))).size, 1);
await admin.doc(`berkas/${ID}-lama`).set({ id_ruang: R, nama: "lama.pdf" }); // data sebelum ada kolom kategori
await ditolak(baca(a, "berkas", `${ID}-lama`));

// 4c. Asuransi: nomor lengkap hanya Kepala, nilai butuh NilaiAset
const V = `V-${t}`;
const asu = (x = {}) => ({ id_versi: V, id_arsip: "AR-99", id_ruang: R, visibilitas: "Dibagikan", jenis: "Kesehatan", penyedia: "AXA", nomor_samar: "•••• 7654", mulai: "2026-01-01", berakhir: "2027-01-01", penerima: "Istri", kontak: "1500", keperluan: "Sakit", ...x });
const ajukan = (c, x = {}, rahasia = {}) => {
  const w = writeBatch(c.db);
  w.set(doc(c.db, "pengajuan", V), { id_versi: V, id_arsip: "AR-99", id_ruang: R, versi_ke: 1, waktu_ubah: "x", jumlah_elemen: 1, visibilitas: "Dibagikan", kategori: "Dokumen" });
  w.set(doc(c.db, "asuransi", V), asu(x));
  w.set(doc(c.db, "asuransi", V, "rahasia", "nomor"), { id_ruang: R, nomor: "AXA-0098-7654", ...rahasia });
  w.set(doc(c.db, "asuransi", V, "rahasia", "nilai"), { id_ruang: R, nilai: 100000000 });
  return w.commit();
};
await ditolak(setDoc(doc(k.db, "asuransi", V), asu())); // tanpa pengajuannya
for (const x of [{ nomor: "AXA-0098-7654" }, { nomor_samar: "AXA-0098-7654" }, { nilai: 1 }, { visibilitas: "Semua" }, { id_ruang: R2 }]) await ditolak(ajukan(k, x));
await ditolak(ajukan(k, {}, { id_ruang: R2 }));
await ditolak(ajukan(a));
await ditolak(ajukan(lain));
await ajukan(k);
const dibagi = (c) => getDocs(query(collection(c.db, "asuransi"), where("id_ruang", "==", R), where("visibilitas", "==", "Dibagikan")));
const nomor = ["asuransi", V, "rahasia", "nomor"], nilai = ["asuransi", V, "rahasia", "nilai"];
assert.equal((await dibagi(a)).size, 1);
assert.equal((await getDocs(query(collection(k.db, "asuransi"), where("id_ruang", "==", R)))).size, 1);
await ditolak(getDocs(query(collection(a.db, "asuransi"), where("id_ruang", "==", R)))); // tanpa saringan visibilitas
assert.equal((await baca(k, ...nomor)).data().nomor, "AXA-0098-7654");
assert.equal((await baca(k, ...nilai)).data().nilai, 100000000);
await ditolak(baca(a, ...nomor));
await ditolak(baca(a, ...nilai));
await atur({ NilaiAset: true });
assert.equal((await baca(a, ...nilai)).data().nilai, 100000000);
await ditolak(baca(a, ...nomor));
await atur({ Dokumen: false, NilaiAset: true });
await ditolak(baca(a, "asuransi", V));
await ditolak(dibagi(a));
await ditolak(baca(a, ...nilai));
await atur({ NilaiAset: true });
for (const c of [a, lain]) for (const x of ["pengajuan", "asuransi"]) await ditolak(updateDoc(doc(c.db, x, V), { visibilitas: "Hanya Kepala" }));
await ditolak(updateDoc(doc(k.db, "pengajuan", V), { versi_ke: 9 })); // riwayat tetap append-only
await ditolak(updateDoc(doc(k.db, "asuransi", V), { penyedia: "Lain" }));
await updateDoc(doc(k.db, "pengajuan", V), { visibilitas: "Hanya Kepala" });
await updateDoc(doc(k.db, "asuransi", V), { visibilitas: "Hanya Kepala" });
await ditolak(baca(a, "asuransi", V));
await ditolak(baca(a, ...nilai));
for (const p of [["asuransi", V], nomor, nilai]) await ditolak(baca(lain, ...p));
await atur({});

// 4d. Resep: hanya Kepala ruang itu yang menulis; Anggota membaca dengan akses Kenangan
const RS = `resep-${t}`, FT = `foto-${t}`;
const rsp = (x = {}) => ({ id: RS, id_ruang: R, nama: "Rendang", dari: "Ibu", asal: "", durasi: "", porsi: "", rasa: "", bahan: ["daging"], langkah: ["masak"], pesan: "", ...x });
const tulisR = (c, x) => setDoc(doc(c.db, "resep", RS), rsp(x));
const daftarR = (c) => getDocs(query(collection(c.db, "resep"), where("id_ruang", "==", R)));
for (const c of [a, lain]) await ditolak(tulisR(c));
for (const x of [{ id_ruang: R2 }, { nama: "" }, { bahan: "daging" }, { bahan: Array(61).fill("x") }, { rahasia: 1 }]) await ditolak(tulisR(k, x));
await tulisR(k);
await tulisR(k, { nama: "Rendang Mama", id_foto: FT });
assert.equal((await daftarR(a)).size, 1);
for (const c of [a, lain]) {
  await ditolak(updateDoc(doc(c.db, "resep", RS), { nama: "x" }));
  await ditolak(deleteDoc(doc(c.db, "resep", RS)));
}
await ditolak(updateDoc(doc(k.db, "resep", RS), { id_ruang: R2 }));
await ditolak(daftarR(lain));
await atur({ Kenangan: false });
await ditolak(baca(a, "resep", RS));
await ditolak(daftarR(a));
await atur({});
// foto resep bisa dihapus Kepala (metadata dulu, lalu potongan); berkas arsip tetap tidak bisa (bagian 4)
await setDoc(refB(k, 0, FT), potong(0));
await setDoc(doc(k.db, "berkas", FT), meta({ id_berkas: FT, id_arsip: "", id_versi: "", id_resep: RS, kategori: "Kenangan", mime: "image/png", jumlah_bagian: 1 }));
await ditolak(getDoc(refB(a, 0, FT)));
await ditolak(deleteDoc(refB(k, 0, FT)));
for (const c of [a, lain]) await ditolak(deleteDoc(doc(c.db, "berkas", FT)));
await deleteDoc(doc(k.db, "berkas", FT));
await deleteDoc(refB(k, 0, FT));
await deleteDoc(doc(k.db, "resep", RS));

// 4e. Alur pemeriksaan milik dataset BI tidak ada lagi di aplikasi
for (const c of [k, a]) {
  await ditolak(setDoc(doc(c.db, "pemeriksaan", V), { id_versi: V, id_ruang: R, keputusan: "Disetujui" }));
  await ditolak(getDocs(query(collection(c.db, "pemeriksaan"), where("id_ruang", "==", R))));
}

// 4f. Anggota yang dikeluarkan langsung kehilangan akses, dan bisa diaktifkan lagi
const status = (c, x) => updateDoc(doc(c.db, "users", a.uid), { status: x });
const permintaan = (x = {}) => setDoc(doc(collection(a.db, "permintaan")), { uid: a.uid, nama: "Anak", id_ruang: R, id_slot: "D01", keperluan: "x", pesan: "", status: "Diproses", ...x });
await ditolak(status(lain, "Nonaktif"));
await ditolak(status(k, "Menunggu"));
await daftarR(a);
await permintaan();
await ditolak(permintaan({ nama: "Ibu" }));
await status(k, "Nonaktif");
await ditolak(daftarR(a));
await ditolak(permintaan());
await ditolak(status(a, "Aktif"));
await status(k, "Aktif");
await daftarR(a);

// 5. Audit: ditulis Kepala atas namanya sendiri atau server; hanya Kepala yang membaca
const jejak = (c, x = {}) => setDoc(doc(c.db, "audit", `${c.uid}-${Object.keys(x)}`), { uid: c.uid, id_ruang: R, nama: "Ayah", aktivitas: "Membuka", ...x });
await jejak(k);
for (const x of [{ uid: a.uid }, { id_ruang: R2 }, { nama: "Ibu" }]) await ditolak(jejak(k, x));
for (const x of [{}, { nama: "Anak" }]) await ditolak(jejak(a, x));
await getDocs(query(collection(k.db, "audit"), where("id_ruang", "==", R)));
await ditolak(getDocs(query(collection(a.db, "audit"), where("id_ruang", "==", R))));

// 6. Superrole hanya data simulasi; Kepala dan Anggota tidak bisa membacanya
const s = await klien(`bi${t}@familia.test`);
await admin.doc(`users/${s.uid}`).set({ uid: s.uid, nama: "BI", email: s.email, role: "superrole", id_ruang: null, status: "Aktif" });
const BI = ["stats/uji", "bi_arsip/AR-UJI", "bi_pengajuan/V-UJI", "bi_pemeriksaan/V-UJI"];
for (const x of BI) await admin.doc(x).set({ id_ruang: "R-UJI" });
const APLIKASI = [`users/${k.uid}`, "arsip/AR-UJI", "pengajuan/V-UJI", "pemeriksaan/V-UJI", "permintaan/x", "resep/x", "aset/x", "audit/x", `gabung/${a.uid}`, `berkas/${ID}`, `berkas/${ID}/bagian/0`, `asuransi/${V}`, `asuransi/${V}/rahasia/nomor`, `asuransi/${V}/rahasia/nilai`];
for (const x of APLIKASI.slice(2, 8)) await admin.doc(x).set({ id_ruang: "R-UJI" });
await admin.doc("dashboards/ruang-pengelola").set({ nama: "lama" });
const tolakSemua = async (c) => {
  for (const x of [...APLIKASI, `ruang/${R}`, "dashboards/ruang-pengelola", "counters/ids"]) {
    await ditolak(getDoc(doc(c.db, x)));
    await ditolak(setDoc(doc(c.db, x), { id_ruang: "R-UJI" }));
  }
  for (const x of ["users", "arsip", "pengajuan", "pemeriksaan", "berkas", "audit", "ruang", "asuransi", "resep"]) {
    await ditolak(getDocs(collection(c.db, x)));
    await ditolak(getDocs(query(collection(c.db, x), where("id_ruang", "==", "R-UJI"))));
  }
  for (const x of BI) await ditolak(setDoc(doc(c.db, x), { a: 1 }));
};
await tolakSemua(s);
await admin.doc(`users/${s.uid}`).update({ id_ruang: "R-UJI" }); // tetap ditolak walau id_ruang-nya salah isi
await tolakSemua(s);
await getDoc(doc(s.db, "users", s.uid)); // profil sendiri, untuk mengenali role saat masuk
for (const x of BI) assert.ok((await getDoc(doc(s.db, x))).exists(), x);
await getDocs(query(collection(s.db, "bi_arsip"), where("id_ruang", "==", "R-UJI")));
for (const c of [k, a, lain]) for (const x of BI) await ditolak(getDoc(doc(c.db, x)));

for (const c of [k, a, lain, s]) await deleteApp(c.app);
console.log("rulescheck OK");
process.exit(0);
