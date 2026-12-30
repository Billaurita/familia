import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type QueryConstraint,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { pantau } from "@/lib/pantau";

type Cb<T> = (rows: T[]) => void;

export function watchCol<T>(name: string, cb: Cb<T>, ...filters: QueryConstraint[]) {
  return pantau(name, (gagal) =>
    onSnapshot(query(collection(db, name), ...filters), (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T)), gagal),
  );
}

export const watchRuangCol = <T>(name: string, id_ruang: string, cb: Cb<T>) =>
  watchCol<T>(name, cb, where("id_ruang", "==", id_ruang));

export function watchDoc<T>(path: string, cb: (row: T | null) => void) {
  return pantau(path, (gagal) => onSnapshot(doc(db, path), (d) => cb(d.exists() ? ({ id: d.id, ...d.data() } as T) : null), gagal));
}

export const nowIso = () => new Date().toISOString();

/** Firestore menolak nilai undefined. */
export const clean = (o: DocumentData) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
