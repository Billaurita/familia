"use client";

import { useSearchParams } from "next/navigation";
import { LuArrowLeft, LuDownload } from "react-icons/lu";
import { Badge } from "@/components/Badge";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/Button";
import { Card, CardHeader } from "@/components/Card";
import { DataTable, Td } from "@/components/DataTable";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { SeedMissing } from "@/components/SeedMissing";
import { bacaJalur, detailWaktu, queryFilter } from "@/controllers/filterBI";
import { useFilterBI, useWaktuBI } from "@/controllers/useFilterBI";
import { fmtTanggal, unduhCsv } from "@/lib/format";

/** Drill-through dari grafik tren Ringkasan Sistem: rincian harian untuk periode yang dipilih di grafik (?waktu=2026.Q1.Mar.12). */
export default function DetailPeriodePage() {
  const { f, qs } = useFilterBI();
  const jalur = bacaJalur(useSearchParams().get("waktu"));
  const w = useWaktuBI(f.kategori);
  if (w === undefined) return <Loading />;
  const periode = jalur.length ? [...jalur].reverse().join(" ") : "Semua periode";
  const d = w && detailWaktu(w, f, jalur);
  const alamat = (j: string[]) => `/admin/detail${queryFilter(f, j.length ? `waktu=${j.join(".")}` : "")}`;

  return (
    <>
      <PageHeader title={`Detail ${periode}`} subtitle="Pengajuan dan keputusan pada periode yang kamu pilih di grafik" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          back={`/admin${qs}`}
          backLabel="Ringkasan Sistem"
          items={[{ label: "Semua periode", href: jalur.length ? alamat([]) : undefined }, ...jalur.map((x, i) => ({ label: x, href: i < jalur.length - 1 ? alamat(jalur.slice(0, i + 1)) : undefined }))]}
        />
        <Button variant="soft" href={`/admin${qs}`}>
          <LuArrowLeft className="size-4" /> Kembali ke Ringkasan
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge>{f.kategori ?? "Semua kategori"}</Badge>
        <Badge>{f.kelompok ? `Kelompok ${f.kelompok}` : "Semua kelompok ruang"}</Badge>
      </div>
      <div className="mt-6 space-y-6">
        {!w ? (
          <SeedMissing />
        ) : !d || !d.harian.length ? (
          <Notice tone="warn">Tidak ada kejadian untuk pilihan ini. Kembali ke Ringkasan, lalu pilih periode lain di grafik.</Notice>
        ) : (
          <>
            <Card>
              <dl className="grid gap-4 text-sm sm:grid-cols-3">
                {(
                  [
                    ["Pengajuan", d.total.pengajuan],
                    ["Keputusan", d.total.keputusan],
                    ["Hari dengan kejadian", d.harian.length],
                  ] as const
                ).map(([label, n]) => (
                  <div key={label}>
                    <dt className="text-neutral-600">{label}</dt>
                    <dd className="mt-1 text-2xl font-semibold">{n.toLocaleString("id-ID")}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
              <Card>
                <CardHeader title="Menurut kategori" />
                <DataTable head={["Kategori", "Pengajuan", "Keputusan"]} minWidth={360}>
                  {d.kategori.map((k) => (
                    <tr key={k.kategori}>
                      <Td className="font-medium">{k.kategori}</Td>
                      <Td>{k.pengajuan}</Td>
                      <Td>{k.keputusan}</Td>
                    </tr>
                  ))}
                </DataTable>
              </Card>
              <Card>
                <CardHeader
                  title="Menurut tanggal"
                  action={
                    <Button variant="ghost" className="h-8 px-2 text-primary-600" onClick={() => unduhCsv(`detail-${jalur.join("-") || "semua"}.csv`, d.harian.map(([tanggal, pengajuan, keputusan]) => ({ tanggal, pengajuan, keputusan })))}>
                      <LuDownload className="size-4" /> CSV
                    </Button>
                  }
                />
                <div className="max-h-[480px] overflow-y-auto">
                  <DataTable head={["Tanggal", "Pengajuan", "Keputusan"]} minWidth={360}>
                    {d.harian.map(([t, a, b]) => (
                      <tr key={t}>
                        <Td className="font-medium">{fmtTanggal(`${t}T12:00:00+07:00`)}</Td>
                        <Td>{a}</Td>
                        <Td>{b}</Td>
                      </tr>
                    ))}
                  </DataTable>
                </div>
              </Card>
            </div>
            <Notice>Keputusan dihitung pada tanggal diputus, jadi pengajuannya bisa berasal dari periode sebelumnya. Data dari dataset simulasi.</Notice>
          </>
        )}
      </div>
    </>
  );
}
