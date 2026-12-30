"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Kategori } from "@/models/types";
import type { StatsWaktu } from "@/models/statsTypes";
import { adaFilter, bacaFilter, FILTER_KOSONG, queryFilter, type FilterBI } from "./filterBI";
import { useStats } from "./useStats";

/**
 * Filter BI aktif dari query string (?kategori=&tahun=&kuartal=&kelompok=). Setiap perubahan = entri riwayat baru,
 * jadi tombol Kembali memulihkan filter sebelumnya. Butuh <Suspense> di atasnya (useSearchParams).
 */
export function useFilterBI() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const f = bacaFilter(sp);
  const ke = (g: FilterBI) => router.push(`${path}${queryFilter(g, sp.toString())}`, { scroll: false });
  return {
    f,
    aktif: adaFilter(f),
    /** query string filter aktif, untuk tautan ke halaman lain agar filter ikut terbawa */
    qs: queryFilter(f),
    // ganti tahun = kuartal lama tidak berlaku lagi
    ubah: (x: Partial<FilterBI>) => ke({ ...f, ...x, ...("tahun" in x && !("kuartal" in x) ? { kuartal: null } : {}) }),
    reset: () => ke(FILTER_KOSONG),
    /** parameter halaman di luar filter BI (mis. status, banding); null = hapus. Filter BI tetap. */
    ubahParam: (k: string, v: string | null) => {
      const q = new URLSearchParams(sp.toString());
      if (v) q.set(k, v);
      else q.delete(k);
      router.push(`${path}${queryFilter(f, q.toString())}`, { scroll: false });
    },
    /** seluruh query string saat ini (filter BI + parameter halaman), untuk tautan kembali ke daftar yang sama persis */
    qsPenuh: sp.toString() ? `?${sp.toString()}` : "",
  };
}

/** stats/waktu untuk kategori aktif; membaca stats/waktu_<Kategori> bila prepare_data.py memecah dokumennya. */
export function useWaktuBI(kategori: Kategori | null) {
  const w = useStats<StatsWaktu>("waktu");
  const pecah = !!kategori && !!w?.pecah?.includes(kategori);
  const wk = useStats<StatsWaktu>(pecah ? `waktu_${kategori!}` : "waktu");
  return w === undefined ? undefined : pecah ? wk : w;
}
