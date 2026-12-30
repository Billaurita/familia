"use client";

import { LuArrowLeft } from "react-icons/lu";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/Button";
import { Card, CardHeader } from "@/components/Card";
import { Scatter } from "@/components/Charts";
import { DataTable, Td } from "@/components/DataTable";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { SeedMissing } from "@/components/SeedMissing";
import { useFilterBI } from "@/controllers/useFilterBI";
import { useStats } from "@/controllers/useStats";
import { fmtAngka, fmtTanggal } from "@/lib/format";
import type { Metrik, StatsModel } from "@/models/statsTypes";

const METRIK: { k: keyof Metrik; label: string; satuan: string; arti: string; lebihKecil: boolean }[] = [
  { k: "r2", label: "R²", satuan: "", arti: "Porsi variasi durasi yang bisa dijelaskan model. Nilai 1 berarti sempurna, 0 berarti setara menebak rata-rata", lebihKecil: false },
  { k: "mae", label: "MAE", satuan: " jam", arti: "Rata-rata selisih prediksi dengan durasi aktual", lebihKecil: true },
  { k: "rmse", label: "RMSE", satuan: " jam", arti: "Seperti MAE, tetapi galat besar diberi bobot lebih berat", lebihKecil: true },
  { k: "mape", label: "MAPE", satuan: "%", arti: "Rata-rata galat dalam persen dari durasi aktual. Durasi 0 jam dilewati", lebihKecil: true },
];

export default function EvaluasiPage() {
  const { qs } = useFilterBI();
  const m = useStats<StatsModel>("model");
  const back = `/admin/analitik${qs}`;
  if (m === undefined) return <Loading />;
  if (!m)
    return (
      <>
        <PageHeader title="Evaluasi Model" />
        <SeedMissing />
      </>
    );
  const g = m.galat_terbesar;
  const ev = m.evaluasi;
  const { xgboost, median, n_uji } = ev ?? m;
  const fmt = (k: keyof Metrik, v: number) => fmtAngka(v, k === "r2" ? 3 : 2);

  return (
    <>
      <PageHeader title="Evaluasi Model" subtitle={`XGBoost dan baseline median menebak jam menuju keputusan pertama, diuji pada data yang sama`} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb back={back} backLabel="Analitik" items={[{ label: "Analitik & Model", href: back }, { label: "Evaluasi" }]} />
        <Button variant="soft" href={`/admin${qs}`}>
          <LuArrowLeft className="size-4" /> Kembali ke Ringkasan
        </Button>
      </div>
      <div className="mt-6 space-y-6">
        <Card>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-neutral-600">Jumlah data uji</dt>
              <dd className="mt-1 text-xl font-semibold">{n_uji.toLocaleString("id-ID")} pengajuan</dd>
            </div>
            <div>
              <dt className="text-neutral-600">Rentang tanggal pengajuan</dt>
              <dd className="mt-1 text-xl font-semibold">{ev ? `${fmtTanggal(ev.tanggal_awal)} sampai ${fmtTanggal(ev.tanggal_akhir)}` : "-"}</dd>
            </div>
            <div>
              <dt className="text-neutral-600">Baseline</dt>
              <dd className="mt-1 text-xl font-semibold">selalu menebak {fmtAngka(m.median_latih)} jam</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-neutral-600">
            Kedua model dinilai pada baris yang sama{ev ? `, dengan keputusan terakhir ${fmtTanggal(ev.putus_akhir)}` : ""}. Data latih ({m.n_latih.toLocaleString("id-ID")} baris)
            hanya berisi keputusan sebelum 1 Sep 2026, jadi tidak tumpang tindih dengan data uji.
          </p>
          {!ev && (
            <div className="mt-3">
              <Notice tone="warn">Rentang tanggal data uji belum ada di stats/model. Jalankan ulang pnpm prepare-data lalu pnpm seed.</Notice>
            </div>
          )}
        </Card>
        <DataTable head={["Metrik", "XGBoost", "Baseline (median latih)", "Arti"]} minWidth={640}>
          {METRIK.map(({ k, label, satuan, arti, lebihKecil }) => {
            const baik = lebihKecil ? xgboost[k] < median[k] : xgboost[k] > median[k];
            return (
              <tr key={k}>
                <Td className="font-semibold">{label}</Td>
                <Td className={baik ? "font-semibold text-approved" : ""}>
                  {fmt(k, xgboost[k])}
                  {satuan}
                </Td>
                <Td>
                  {fmt(k, median[k])}
                  {satuan}
                </Td>
                <Td className="text-neutral-600">
                  {arti}. {lebihKecil ? "Makin kecil makin baik." : "Makin besar makin baik."}
                </Td>
              </tr>
            );
          })}
        </DataTable>
        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader title="Aktual vs prediksi (XGBoost)" />
            <Scatter points={m.scatter} />
            <p className="mt-3 text-xs text-neutral-600">
              Sumbu X adalah durasi aktual dan sumbu Y prediksinya, dalam jam. Garis putus-putus oranye (y = x) menandai prediksi sempurna. Titik di atas garis diprediksi terlalu lama, titik di bawahnya terlalu cepat. Grafik menampilkan {m.scatter.length} dari {n_uji} baris uji, sedangkan tabel dihitung dari semuanya.
            </p>
          </Card>
          <div className="space-y-6">
            <div className="rounded-[20px] bg-primary-500 p-5 text-white">
              <h2 className="text-lg font-semibold">Arti MAE {fmtAngka(m.xgboost.mae)} jam</h2>
              <p className="mt-2 text-sm opacity-95">
                Prediksi XGBoost rata-rata meleset {fmtAngka(m.xgboost.mae)} jam, bisa terlalu cepat atau terlalu lambat. Kalau semua pengajuan ditebak {fmtAngka(m.median_latih)} jam (median data latih), melesetnya {fmtAngka(m.median.mae)} jam. Selisihnya {fmtAngka(m.median.mae - m.xgboost.mae)} jam.
              </p>
            </div>
            <Card>
              <CardHeader title="Contoh galat besar" />
              <p className="text-sm">
                <b>{g.id_versi}</b>: aktual {fmtAngka(g.aktual)} jam, prediksi {fmtAngka(g.prediksi)} jam. Selisihnya {fmtAngka(Math.abs(g.aktual - g.prediksi))} jam, sekitar{" "}
                {fmtAngka(Math.abs(g.aktual - g.prediksi) / m.xgboost.mae, 1)} kali MAE.
              </p>
              <p className="mt-2 text-xs text-neutral-600">
                Ini galat terbesar di data uji. Model hanya tahu informasi saat pengajuan masuk ({m.fitur.join(", ")}), jadi penundaan karena sebab lain tidak bisa ditebak.
              </p>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
