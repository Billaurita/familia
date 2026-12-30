// Uji alur simpan, daftar, dan undang memakai kode models/ dan controllers/ yang asli, di emulator. Dijalankan `pnpm rulescheck`.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

// Dipaksa ke emulator: data uji tidak boleh pernah tertulis ke project asli.
Object.assign(process.env, {
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  NEXT_PUBLIC_USE_EMULATOR: "1",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-familia",
  NEXT_PUBLIC_FIREBASE_API_KEY: "demo-key",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "x",
});
// "@/..." dan impor tanpa ekstensi biasanya diurus Next.js
const akar = new URL("../", import.meta.url).href;
registerHooks({
  resolve(s, ctx, lanjut) {
    if (!s.startsWith("@/") && !(s.startsWith(".") && ctx.parentURL?.startsWith(akar) && !ctx.parentURL.includes("node_modules"))) return lanjut(s, ctx);
    const url = s.startsWith("@/") ? new URL(s.slice(2), akar).href : new URL(s, ctx.parentURL).href;
    return lanjut(existsSync(fileURLToPath(`${url}.ts`)) ? `${url}.ts` : url, ctx);
  },
});

const { getAuth } = await import("firebase-admin/auth");
const { getFirestore } = await import("firebase-admin/firestore");
const { signInWithEmailAndPassword, signOut } = await import("firebase/auth");
const { adminApp } = await import("../lib/firebaseAdmin.ts");
const { auth } = await import("../lib/firebase.ts");
const { daftar, emailTerverifikasi } = await import("../controllers/authController.ts");
const { simpanArsip, ubahVisibilitas } = await import("../models/arsipModel.ts");
const { hapusResep, simpanResep } = await import("../models/resepModel.ts");
const { kirimGabung, putuskanGabung, ubahUser, undangPengguna } = await import("../models/userModel.ts");

const admin = getFirestore(adminApp());
const akun = getAuth(adminApp());
const t = Date.now();
const SANDI = "uji-lokal-123";
const isi = async (p) => (await admin.doc(p).get()).data();
const baris = async (col, id_ruang) => (await admin.collection(col).where("id_ruang", "==", id_ruang).get()).docs.map((d) => d.data());
const adaAkun = (email) => akun.getUserByEmail(email).then(() => true, () => false);
const masuk = (u) => signInWithEmailAndPassword(auth, u.email, SANDI);
const form = (role, nama, x = {}) => ({ role, nama, email: `${role}${t}@alur.test`, sandi: SANDI, email_kepala: `kepala${t}@alur.test`, keterangan: "", ...x });

// ---- Daftar ----
const dk = form("kepala", "Ayah");
await assert.rejects(daftar({ ...dk, nama: "x".repeat(101) })); // profil ditolak aturan
assert.equal(await adaAkun(dk.email), false, "akun gagal daftar harus terhapus");
await akun.createUser({ email: dk.email, password: SANDI }); // sisa pendaftaran yang terputus sebelum profil tertulis
await assert.rejects(daftar({ ...dk, sandi: "sandi-lain-456" }), /email-already-in-use/);
const k = await daftar(dk);
assert.equal((await isi(`users/${k.uid}`)).role, "kepala");
await assert.rejects(daftar(dk), /email-already-in-use/); // akun lengkap tidak bisa ditimpa
assert.equal((await isi(`users/${k.uid}`)).nama, "Ayah");

const a = await daftar(form("anggota", "Anak"));
await assert.rejects(kirimGabung(a, a.email_kepala), /permission/i);
await akun.updateUser(a.uid, { emailVerified: true });
assert.equal(await emailTerverifikasi(auth.currentUser), true);
await kirimGabung(a, a.email_kepala);

// ---- Simpan arsip ----
await masuk(k);
await putuskanGabung(k, await isi(`gabung/${a.uid}`), true);
const R = k.id_ruang;
const metadata = (judul) => ({ judul, anggota_terkait: "Ayah", lokasi: "Lemari", pemegang: "Ibu", tanggal_dokumen: "2026-01-01", bentuk: ["Asli"], catatan: "" });
const berkas = (x) => ({ nama: `${x}.pdf`, mime: "application/pdf", bytes: new TextEncoder().encode(`%PDF-${x}`) });
// dua perangkat menyimpan slot kosong yang sama bersamaan
await Promise.all(["satu", "dua"].map((x) => simpanArsip({ user: k, id_slot: "D01", metadata: metadata(x), visibilitas: "Dibagikan", berkas: berkas(x) })));
let arsip = await baris("arsip", R);
let versi = (await baris("pengajuan", R)).sort((x, y) => x.versi_ke - y.versi_ke);
assert.equal(arsip.length, 1);
assert.deepEqual(versi.map((v) => [v.versi_ke, v.visibilitas]), [[1, "Hanya Kepala"], [2, "Dibagikan"]]);
assert.equal(arsip[0].id_versi, versi[1].id_versi);
assert.notEqual(versi[0].metadata.judul, versi[1].metadata.judul); // keterangan lama tetap tersimpan
assert.equal((await isi(`berkas/${versi[0].id_berkas}`)).visibilitas, "Hanya Kepala");
assert.equal((await baris("audit", R)).filter((l) => l.tipe === "arsip").length, 2);

// tanpa berkas baru: berkas sebelumnya diteruskan dan ikut pilihan yang baru
await simpanArsip({ user: k, id_slot: "D01", arsip: arsip[0], versi: versi[1], metadata: metadata("tiga"), visibilitas: "Hanya Kepala" });
[arsip, versi] = [await baris("arsip", R), (await baris("pengajuan", R)).sort((x, y) => x.versi_ke - y.versi_ke)];
assert.equal(versi[2].id_berkas, versi[1].id_berkas);
assert.ok(versi.every((v) => v.visibilitas === "Hanya Kepala"));
await assert.rejects(ubahVisibilitas(k, arsip[0], versi[1], "Dibagikan"), /baru saja diperbarui/);
await ubahVisibilitas(k, arsip[0], versi[2], "Dibagikan");
assert.deepEqual([(await isi(`arsip/${arsip[0].id_arsip}`)).visibilitas, (await isi(`berkas/${versi[2].id_berkas}`)).visibilitas], ["Dibagikan", "Dibagikan"]);

// arsip lama (id AR-, tanpa kolom baru) tetap dipakai, dan data polis lamanya ikut tertutup
const umum = { jenis: "Jiwa", keperluan: "Umum", penyedia: "AXA", mulai: "2026-01-01", berakhir: "", penerima: "Istri", kontak: "1500" };
const lama = { id_arsip: `AR-${t}`, id_ruang: R, id_slot: "D07", judul: "Polis" };
const v1 = { id_versi: `V${t}`, id_arsip: lama.id_arsip, id_ruang: R, versi_ke: 1, waktu_ubah: "2026-01-01T00:00:00Z", jumlah_elemen: 1, visibilitas: "Dibagikan" };
await admin.doc(`arsip/${lama.id_arsip}`).set(lama);
await admin.doc(`pengajuan/${v1.id_versi}`).set(v1);
await admin.doc(`asuransi/${v1.id_versi}`).set({ ...umum, id_versi: v1.id_versi, id_arsip: lama.id_arsip, id_ruang: R, visibilitas: "Dibagikan", nomor_samar: "" });
await simpanArsip({ user: k, id_slot: "D07", arsip: lama, versi: v1, metadata: metadata("Polis"), visibilitas: "Hanya Kepala", asuransi: { ...umum, nomor: "AXA-0098-7654", nilai: 5 } });
const v2 = (await baris("pengajuan", R)).find((v) => v.id_arsip === lama.id_arsip && v.versi_ke === 2);
for (const p of [`asuransi/${v1.id_versi}`, `asuransi/${v2.id_versi}`, `pengajuan/${v1.id_versi}`]) assert.equal((await isi(p)).visibilitas, "Hanya Kepala", p);

// ---- Resep: riwayat ditulis bersama perubahannya ----
const resep = { nama: "Rendang", dari: "Ibu", asal: "", durasi: "", porsi: "", rasa: "", bahan: ["daging"], langkah: ["masak"], pesan: "" };
await simpanResep({ user: k, isi: resep });
const [r] = await baris("resep", R);
await assert.rejects(simpanResep({ user: k, lama: r, isi: { ...resep, nama: "" } }), /permission/i);
await hapusResep(k, r);
assert.deepEqual((await baris("audit", R)).filter((l) => l.tipe === "resep").map((l) => l.aktivitas).sort(), ["Menambah resep", "Menghapus resep"]);

// ---- Undang dan keluarkan ----
const undangan = { email: `undang${t}@alur.test`, id_ruang: R };
await assert.rejects(undangPengguna(k, { ...undangan, id_ruang: "R-LAIN", nama: "Kakak" }), /permission/i);
assert.equal(await adaAkun(undangan.email), false, "undangan gagal tidak boleh mengunci email");
await undangPengguna(k, { ...undangan, nama: "Kakak" });
const u = (await baris("users", R)).find((x) => x.email === undangan.email);
assert.equal(u.status, "Aktif");
await ubahUser(k, u, { status: "Nonaktif" }, "Keluarkan anggota");
assert.equal((await isi(`users/${u.uid}`)).status, "Nonaktif");

await signOut(auth);
console.log("alurcheck OK");
process.exit(0);
