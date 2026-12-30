"use client";

import { useEffect, useState } from "react";
import { watchStats } from "@/models/kontenModel";
import type { StatsId } from "@/models/statsTypes";

/** Dengarkan satu dokumen statistik agregat (stats/system|waktu|waktu_<Kategori>|slot|model|cluster|nlp). */
export function useStats<T>(id: StatsId) {
  const [v, setV] = useState<T | null | undefined>(undefined);
  useEffect(() => watchStats<T>(id, setV), [id]);
  return v; // undefined = memuat, null = belum di-seed
}
