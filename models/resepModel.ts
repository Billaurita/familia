import { collection, doc, getDoc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { catatAudit } from "./auditModel";
import { hapusBagian, unggahBagian, type BerkasBaru } from "./berkasModel";
import { clean, nowIso } from "./db";
import type { Berkas, IsianResep, Resep, UserDoc } from "./types";

const refResep = (id: string) => doc(db, "resep", id);
const refBerkas = (id: string) => doc(db, "berkas", id);

/** Foto lama tidak disimpan: metadatanya dihapus di batch yang sama, lalu potongannya. */
const fotoLama = async (r?: Resep) => (r?.id_foto ? ((await getDoc(refBerkas(r.id_foto))).data() as Berkas | undefined) : undefined);

/** Tambah (tanpa `lama`) atau ubah resep. `foto`: berkas baru, null = hapus foto, undefined = biarkan. */
export async function simpanResep(p: { user: UserDoc; lama?: Resep; isi: IsianResep; foto?: BerkasBaru | null; kemajuan?: (persen: number) => void }) {
  const id_ruang = p.user.id_ruang!;
  const ref = p.lama ? refResep(p.lama.id) : doc(collection(db, "resep"));
  const buang = p.foto === undefined ? undefined : await fotoLama(p.lama);
  const unggahan = p.foto && (await unggahBagian(id_ruang, p.foto.bytes, p.kemajuan ?? (() => {})));
  try {
    const b = writeBatch(db);
    const id_foto = p.foto === undefined ? p.lama?.id_foto : unggahan?.id;
    b.set(ref, clean({ ...p.isi, id: ref.id, id_ruang, id_foto }));
    if (unggahan)
      b.set(refBerkas(unggahan.id), {
        id_berkas: unggahan.id,
        id_ruang,
        id_arsip: "",
        id_versi: "",
        id_resep: ref.id,
        kategori: "Kenangan",
        visibilitas: "Dibagikan",
        nama: p.foto!.nama.slice(-200),
        mime: p.foto!.mime,
        ukuran: p.foto!.bytes.length,
        jumlah_bagian: unggahan.jumlah,
        diunggah_oleh: p.user.uid,
        waktu: nowIso(),
      } satisfies Berkas);
    if (buang) b.delete(refBerkas(buang.id_berkas));
    catatAudit(b, p.user, "resep", p.lama ? "Mengubah resep" : "Menambah resep", p.isi.nama, "Tersimpan");
    await b.commit();
  } catch (e) {
    if (unggahan) hapusBagian(unggahan.id, unggahan.jumlah);
    throw e;
  }
  if (buang) hapusBagian(buang.id_berkas, buang.jumlah_bagian);
}

export async function hapusResep(user: UserDoc, r: Resep) {
  const foto = await fotoLama(r);
  const b = writeBatch(db);
  b.delete(refResep(r.id));
  if (foto) b.delete(refBerkas(foto.id_berkas));
  catatAudit(b, user, "resep", "Menghapus resep", r.nama, "Dihapus");
  await b.commit();
  if (foto) hapusBagian(foto.id_berkas, foto.jumlah_bagian);
}
