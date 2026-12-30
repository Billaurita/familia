"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { watchArsip, watchArsipDibagikan, watchPemeriksaanBI, watchPengajuan, watchPengajuanDibagikan, type Awalan } from "@/models/arsipModel";
import type { Arsip, Kategori, Pemeriksaan, Pengajuan } from "@/models/types";
import { hitungArsip } from "./anggotaController";
import { hitungRuang, type DataRuang } from "./ruangController";

interface RuangState {
  id_ruang: string;
  arsip: Arsip[];
  pengajuan: Pengajuan[];
  pemeriksaan: Pemeriksaan[]; // hanya data BI
  data: DataRuang;
  siap: boolean;
}

const Ctx = createContext<RuangState | null>(null);

/** Dengarkan metadata satu ruang secara realtime. `kategori` diisi untuk Anggota: hanya arsip yang dibagikan di kategori itu yang diminta. */
export function RuangProvider({ id_ruang, awalan = "", kategori, children }: { id_ruang: string; awalan?: Awalan; kategori?: Kategori[]; children: React.ReactNode }) {
  const [arsip, setArsip] = useState<Arsip[] | null>(null);
  const [pengajuan, setPengajuan] = useState<Pengajuan[] | null>(null);
  const [pemeriksaan, setPemeriksaan] = useState<Pemeriksaan[] | null>(null);

  const pilihan = kategori?.join();
  useEffect(() => {
    if (pilihan !== undefined) {
      const k = pilihan.split(",").filter(Boolean) as Kategori[];
      const s = [watchArsipDibagikan(id_ruang, k, setArsip), watchPengajuanDibagikan(id_ruang, k, setPengajuan)];
      return () => s.forEach((f) => f());
    }
    const s = [watchArsip(id_ruang, setArsip, awalan), watchPengajuan(id_ruang, setPengajuan, awalan)];
    if (awalan) s.push(watchPemeriksaanBI(id_ruang, setPemeriksaan));
    return () => s.forEach((f) => f());
  }, [id_ruang, awalan, pilihan]);

  const value = useMemo(
    () => ({
      id_ruang,
      arsip: arsip ?? [],
      pengajuan: pengajuan ?? [],
      pemeriksaan: pemeriksaan ?? [],
      data: awalan ? hitungRuang(arsip ?? [], pengajuan ?? [], pemeriksaan ?? []) : hitungArsip(arsip ?? [], pengajuan ?? []),
      siap: !!(arsip && pengajuan && (pemeriksaan || !awalan)),
    }),
    [id_ruang, awalan, arsip, pengajuan, pemeriksaan],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRuang() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRuang harus di dalam RuangProvider");
  return v;
}
