import { collection, doc, runTransaction, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { clean, nowIso, watchCol, watchRuangCol } from "./db";
import { catatAudit } from "./auditModel";
import { hapusBagian, unggahBagian, type BerkasBaru } from "./berkasModel";
import { tulisAsuransi } from "./asuransiModel";
import { slotAsuransi, slotById } from "./slotAplikasi";
import type { Arsip, Berkas, IsianAsuransi, Kategori, MetadataArsip, Pemeriksaan, Pengajuan, UserDoc, Visibilitas } from "./types";

/** "" = data aplikasi; "bi_" = data simulasi untuk dashboard BI (ditulis pnpm seed). */
export type Awalan = "" | "bi_";
export const watchArsip = (r: string, cb: (x: Arsip[]) => void, a: Awalan = "") => watchRuangCol(`${a}arsip`, r, cb);
export const watchPengajuan = (r: string, cb: (x: Pengajuan[]) => void, a: Awalan = "") => watchRuangCol(`${a}pengajuan`, r, cb);
/** Keputusan pemeriksaan hanya ada di dataset simulasi BI. */
export const watchPemeriksaanBI = (r: string, cb: (x: Pemeriksaan[]) => void) => watchRuangCol("bi_pemeriksaan", r, cb);

/** Arsip di ruang Anggota: hanya yang dibagikan, satu kueri per kategori karena firestore.rules menolak kueri yang lebih luas. */
function watchDibagikan<T>(nama: "arsip" | "pengajuan", r: string, kategori: Kategori[], cb: (x: T[]) => void) {
  const hasil = new Map<Kategori, T[]>();
  const berhenti = kategori.map((k) =>
    watchCol<T>(
      nama,
      (x) => {
        hasil.set(k, x);
        if (hasil.size === kategori.length) cb([...hasil.values()].flat());
      },
      where("id_ruang", "==", r),
      where("visibilitas", "==", "Dibagikan"),
      where("kategori", "==", k),
    ),
  );
  if (!kategori.length) cb([]);
  return () => berhenti.forEach((f) => f());
}
export const watchArsipDibagikan = (r: string, k: Kategori[], cb: (x: Arsip[]) => void) => watchDibagikan("arsip", r, k, cb);
export const watchPengajuanDibagikan = (r: string, k: Kategori[], cb: (x: Pengajuan[]) => void) => watchDibagikan("pengajuan", r, k, cb);

/**
 * Simpan arsip baru (slot kosong) atau versi baru. Versi lama tidak ditimpa, tetapi ditutup untuk Anggota.
 * Potongan berkas diunggah lebih dulu; metadatanya ikut transaksi ini, jadi tidak ada berkas setengah jadi.
 */
export async function simpanArsip(p: {
  user: UserDoc;
  id_slot: string;
  /** arsip dan versi terakhir yang tampil di layar; transaksi memakai isi terbaru dari server */
  arsip?: Arsip;
  versi?: Pengajuan;
  metadata: MetadataArsip;
  visibilitas: Visibilitas;
  asuransi?: IsianAsuransi;
  berkas?: BerkasBaru | null;
  kemajuan?: (persen: number) => void;
}) {
  const id_ruang = p.user.id_ruang!;
  const { visibilitas } = p;
  const { kategori } = slotById(p.id_slot)!;
  const { judul, anggota_terkait, lokasi, pemegang, tanggal_dokumen, bentuk, catatan } = p.metadata;
  const metadata = clean({ judul, anggota_terkait, lokasi, pemegang, tanggal_dokumen, bentuk, catatan }) as MetadataArsip;
  const id_arsip = p.arsip?.id_arsip ?? `${id_ruang}-${p.id_slot}`;
  const id_versi = doc(collection(db, "pengajuan")).id;
  const unggahan = p.berkas && (await unggahBagian(id_ruang, p.berkas.bytes, p.kemajuan ?? (() => {})));

  return runTransaction(db, async (tx) => {
    const arsip = (await tx.get(doc(db, "arsip", id_arsip))).data() as Arsip | undefined;
    const idLama = arsip?.id_versi ?? p.versi?.id_versi;
    const lama = idLama ? ((await tx.get(doc(db, "pengajuan", idLama))).data() as Pengajuan) : undefined;
    const polisLama = idLama && p.asuransi && (await tx.get(doc(db, "asuransi", idLama))).exists();

    const v: Pengajuan = {
      id_versi,
      id_arsip,
      id_ruang,
      versi_ke: (lama?.versi_ke ?? 0) + 1,
      waktu_ubah: nowIso(),
      jumlah_elemen: Object.values(metadata).filter((x) => (Array.isArray(x) ? x.length : x)).length,
      diajukan_oleh: p.user.nama,
      id_berkas: unggahan?.id ?? lama?.id_berkas,
      visibilitas,
      kategori,
      metadata,
    };
    tx.set(doc(db, "arsip", id_arsip), { ...metadata, id_arsip, id_ruang, id_slot: p.id_slot, kategori, visibilitas, id_versi } satisfies Arsip);
    tx.set(doc(db, "pengajuan", id_versi), clean(v));
    if (p.asuransi) tulisAsuransi(tx, v, visibilitas, p.asuransi);
    if (lama) tx.update(doc(db, "pengajuan", lama.id_versi), { visibilitas: "Hanya Kepala" });
    if (polisLama) tx.update(doc(db, "asuransi", idLama), { visibilitas: "Hanya Kepala" });
    if (lama?.id_berkas) tx.update(doc(db, "berkas", lama.id_berkas), { visibilitas: unggahan ? "Hanya Kepala" : visibilitas });
    if (unggahan)
      tx.set(doc(db, "berkas", unggahan.id), {
        id_berkas: unggahan.id,
        id_ruang,
        id_arsip,
        id_versi,
        nama: p.berkas!.nama.slice(-200), // ekor nama memuat ekstensinya
        mime: p.berkas!.mime,
        ukuran: p.berkas!.bytes.length,
        jumlah_bagian: unggahan.jumlah,
        diunggah_oleh: p.user.uid,
        waktu: v.waktu_ubah,
        visibilitas,
        kategori,
      } satisfies Berkas);
    catatAudit(tx, p.user, "arsip", lama ? "Memperbarui arsip" : "Menyimpan arsip", `${judul || p.id_slot} (${p.id_slot})`, "Tersimpan");
    return v;
  }).catch((e) => {
    if (unggahan) hapusBagian(unggahan.id, unggahan.jumlah);
    throw e;
  });
}

/** Ubah siapa yang bisa melihat simpanan terbaru, tanpa membuat versi baru. Versi lama selalu tertutup. */
export async function ubahVisibilitas(user: UserDoc, arsip: Arsip, versi: Pengajuan, visibilitas: Visibilitas) {
  const { id_arsip, id_slot, judul } = arsip;
  const { id_versi, id_berkas } = versi;
  await runTransaction(db, async (tx) => {
    const kini = (await tx.get(doc(db, "arsip", id_arsip))).data() as Arsip | undefined;
    if (kini?.id_versi && kini.id_versi !== id_versi) throw new Error("Arsip ini baru saja diperbarui. Coba lagi.");
    const adaPolis = slotAsuransi(id_slot) && (await tx.get(doc(db, "asuransi", id_versi))).exists();
    tx.update(doc(db, "arsip", id_arsip), { visibilitas, id_versi, kategori: slotById(id_slot)!.kategori });
    tx.update(doc(db, "pengajuan", id_versi), { visibilitas });
    if (id_berkas) tx.update(doc(db, "berkas", id_berkas), { visibilitas });
    if (adaPolis) tx.update(doc(db, "asuransi", id_versi), { visibilitas });
    catatAudit(tx, user, "akses", "Ubah visibilitas", `${judul || id_slot} (${id_slot})`, visibilitas);
  });
}
