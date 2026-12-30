import { Notice } from "./Notice";

export function SeedMissing() {
  return <Notice tone="warn">Data agregat belum ada di Firestore. Jalankan <code>pnpm seed</code> (lihat README) lalu muat ulang halaman.</Notice>;
}
