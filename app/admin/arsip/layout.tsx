"use client";

import { RuangProvider } from "@/controllers/RuangProvider";
import { RUANG_DEMO } from "@/controllers/arsipBI";

/** Drill-through ke ruang contoh R-DEMO dari dataset simulasi (koleksi bi_*), bukan data aplikasi. */
export default function ArsipDemoLayout({ children }: { children: React.ReactNode }) {
  return <RuangProvider id_ruang={RUANG_DEMO} awalan="bi_">{children}</RuangProvider>;
}
