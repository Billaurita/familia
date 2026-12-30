import { addDoc, collection, doc, limit, onSnapshot, orderBy, query, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { pantau } from "@/lib/pantau";
import { nowIso, watchDoc, watchRuangCol } from "./db";
import type { StatsId } from "./statsTypes";
import type { Audit, Permintaan, Resep, UserDoc } from "./types";

export const watchResep = (r: string, cb: (x: Resep[]) => void) => watchRuangCol("resep", r, cb);

export const MAKS_AUDIT = 200;
/** Aktivitas terbaru dulu, paling banyak MAKS_AUDIT. Selama indeks firestore.indexes.json belum dibuat, seluruh riwayat dibaca lalu dipotong di sini. */
export function watchAuditRuang(r: string, cb: (x: Audit[]) => void) {
  const semua = query(collection(db, "audit"), where("id_ruang", "==", r));
  const terbaru = query(semua, orderBy("waktu", "desc"), limit(MAKS_AUDIT));
  let adaIndeks = true;
  return pantau("audit", (gagal) => {
    const dengar = (): (() => void) =>
      onSnapshot(
        adaIndeks ? terbaru : semua,
        (s) => cb(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Audit).sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, MAKS_AUDIT)),
        (e) => {
          if (e.code !== "failed-precondition" || !adaIndeks) return gagal(e);
          adaIndeks = false;
          berhenti = dengar();
        },
      );
    let berhenti = dengar();
    return () => berhenti();
  });
}

export const watchPermintaan = (r: string, cb: (x: Permintaan[]) => void) => watchRuangCol("permintaan", r, cb);

export const kirimPermintaan = (u: UserDoc, d: Pick<Permintaan, "id_slot" | "keperluan" | "sebelum" | "bentuk" | "pesan">) =>
  addDoc(collection(db, "permintaan"), {
    ...d,
    id_ruang: u.id_ruang,
    uid: u.uid,
    nama: u.nama,
    status: "Diproses",
    dikirim: nowIso(),
  });

export const ubahPermintaan = (id: string, d: Partial<Permintaan>) => updateDoc(doc(db, "permintaan", id), d);

// ---- Statistik agregat hasil scripts/prepare_data.py ----
// Disimpan sebagai string JSON karena Firestore tidak mendukung array bersarang (scatter, dendrogram).
export const watchStats = <T>(id: StatsId, cb: (x: T | null) => void) =>
  watchDoc<{ json: string }>(`stats/${id}`, (d) => cb(d ? (JSON.parse(d.json) as T) : null));
