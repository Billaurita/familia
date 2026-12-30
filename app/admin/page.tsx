"use client";

import { LuBot, LuChartPie, LuClock, LuDownload, LuGauge, LuInbox, LuRotateCcw, LuUsers } from "react-icons/lu";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Card, CardHeader } from "@/components/Card";
import { BarList, DonatBagian, DrillChart, DrillCrumbs, Kolom, LineChart } from "@/components/Charts";
import { DataTable, Td } from "@/components/DataTable";
import { Select } from "@/components/Field";
import { KpiCard } from "@/components/KpiCard";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { SeedMissing } from "@/components/SeedMissing";
import { RUANG_DEMO } from "@/controllers/arsipBI";
import { DAX, MODEL_DAX } from "@/controllers/daxBI";
import { BULAN } from "@/controllers/ruangController";
import { bulanDalamPeriode, drillKelengkapan, HARI, kuartalTersedia, labelFilter, perubahanBI, puncak, queryFilter, ringkasBI, SEBARAN, tahunTersedia, trenKelengkapan, USIA, type FilterBI, type RingkasanBI } from "@/controllers/filterBI";
import { useFilterBI, useWaktuBI } from "@/controllers/useFilterBI";
import { useStats } from "@/controllers/useStats";
import { fmtAngka, fmtTanggal, fmtWaktu, unduhCsv } from "@/lib/format";
import { KATEGORI } from "@/models/slots";
import type { StatsModel, StatsSlot, StatsSystem } from "@/models/statsTypes";
import type { Kategori } from "@/models/types";

const KAT_WARNA: Record<string, string> = { Silsilah: "bg-silsilah", Dokumen: "bg-dokumen", Aset: "bg-aset", Kenangan: "bg-kenangan" };
const USIA_LABEL = { "0-30": "0-30 hari", "31-90": "31-90 hari", ">90": "> 90 hari" };
const USIA_WARNA = { "0-30": "bg-accent-green", "31-90": "bg-accent-yellow", ">90": "bg-accent-orange" };
const menunggu = (r: RingkasanBI) => USIA.reduce((a, u) => a + r.antrean[u], 0);
const persen = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);

const WARNA_USIA = { "0-30": "var(--color-accent-green)", "31-90": "var(--color-accent-yellow)", ">90": "var(--color-accent-orange)" };
const SENIN_DULU = [...HARI.slice(1), HARI[0]];

/** "+117 dari Q3 2026"; null = tidak ada periode pembanding. */
const naikTurun = (n: number | null | undefined, satuan: string, dari?: string) => (n == null ? null : n === 0 ? `tetap sejak ${dari}` : `${n > 0 ? "+" : ""}${fmtAngka(n)}${satuan} dari ${dari}`);

function Ekspor({ nama, f, rows }: { nama: string; f: FilterBI; rows: () => object[] }) {
  const slug = labelFilter(f).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (
    <Button variant="ghost" className="h-8 px-2 text-primary-600" title="Unduh CSV" aria-label={`Ekspor CSV ${nama}`} onClick={() => unduhCsv(`${nama}-${slug}.csv`, rows().map((r) => ({ filter: labelFilter(f), ...r })))}>
      <LuDownload className="size-4" />
    </Button>
  );
}

const MODE_SUMBER = [
  { kode: "demo", label: "Demo statis", ket: "Dataset simulasi diolah prepare-data menjadi data/seed.json, lalu ditulis ke Firestore dengan pnpm seed." },
  { kode: "ekspor", label: "Pembaruan ekspor", ket: "Sistem operasional mengekspor metadata secara berkala, lalu agregatnya dihitung ulang. Belum dipasang, hanya gambaran." },
  { kode: "otomatis", label: "Integrasi otomatis", ket: "Agregat dihitung ulang setiap ada kejadian baru. Belum dipasang, hanya gambaran." },
] as const;

function Lipat({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <details className="rounded-[20px] bg-white p-5 shadow-card">
      <summary className="cursor-pointer text-sm font-semibold">{judul}</summary>
      <div className="mt-4 space-y-4 text-sm">{children}</div>
    </details>
  );
}

function TentangData({ s, r }: { s: StatsSystem; r: RingkasanBI | null }) {
  const m = s.meta ?? { sumber: "demo" as const };
  const k = s.kualitas;
  return (
    <Lipat judul="Sumber dan kualitas data">
      <p className="text-neutral-600">
        Semua angka di dashboard ini berasal dari dataset simulasi dan baru berubah setelah pnpm seed dijalankan lagi. Tidak ada data dari aplikasi keluarga.
        {m.dibangun && ` Diolah ${fmtWaktu(m.dibangun)} WIB${m.dataset ? ` dari ${m.dataset}` : ""}.`} Terakhir diperbarui {m.diperbarui ? `${fmtWaktu(m.diperbarui)} WIB` : "tidak tercatat (seed lama)"}.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        {MODE_SUMBER.map((x) => (
          <div key={x.kode} className={`rounded-2xl p-3 ${m.sumber === x.kode ? "bg-primary-50" : "border border-neutral-200 text-neutral-600"}`}>
            <b>
              {x.label}
              {m.sumber === x.kode && " (dipakai sekarang)"}
            </b>
            <span className="mt-1 block text-xs">{x.ket}</span>
          </div>
        ))}
      </div>
      <h3 className="font-semibold">Hasil pembersihan (tidak ikut filter)</h3>
      <ul className="list-disc space-y-1 pl-5 text-neutral-600">
        <li>{k.anomali_waktu} keputusan tercatat lebih awal dari pengajuannya, jadi tidak ikut histogram, median, dan p90.</li>
        <li>{k.jumlah_elemen_kosong} jumlah_elemen kosong ditulis &quot;tidak tercatat&quot;, bukan nol. Ada juga {k.catatan_kosong} catatan kosong.</li>
        <li>
          {Object.values(k.duplikat_identik).reduce((a, b) => a + b, 0)} salinan identik dihapus: arsip {k.awal.arsip} menjadi {k.akhir.arsip}, pengajuan {k.awal.pengajuan} menjadi {k.akhir.pengajuan}, pemeriksaan {k.awal.pemeriksaan} menjadi {k.akhir.pemeriksaan}.
        </li>
        <li>{k.kunci_yatim} kunci yatim dan {k.pasangan_ganda} pasangan ruang dan slot ganda setelah kunci dirapikan.</li>
      </ul>
      {!!r?.anomali?.length && (
        <p className="text-neutral-600">
          Keputusan anomali per bulan dalam filter ini: {r.anomali.map(([b, n]) => `${BULAN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)} (${n})`).join(", ")}.
        </p>
      )}
    </Lipat>
  );
}

function RumusDax() {
  return (
    <Lipat judul="Rumus ukuran (DAX)">
      <p className="text-neutral-600">Padanan rumus KPI kalau dibuat di Power BI. Dashboard ini menghitung angkanya dengan Python dan TypeScript, bukan dengan mesin DAX.</p>
      <p className="text-neutral-600">{MODEL_DAX}</p>
      {DAX.map((x) => (
        <div key={x.ukuran}>
          <h3 className="font-semibold">{x.ukuran}</h3>
          <pre className="mt-1 overflow-x-auto rounded-xl bg-neutral-50 p-3 text-xs">{x.rumus}</pre>
        </div>
      ))}
    </Lipat>
  );
}

/** Kartu sumber angka Chatbot BI: ?sorot=<id> menyorot dan menggulir ke kartu ini. */
function Sorot({ id, className = "", children }: { id: string; className?: string; children: React.ReactNode }) {
  const on = useSearchParams().get("sorot") === id;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (on) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [on]);
  return (
    <div ref={ref} id={`kartu-${id}`} className={`${className} ${on ? "rounded-[20px] ring-4 ring-primary-300 ring-offset-2" : ""}`}>
      {children}
    </div>
  );
}

/** Drill kelengkapan: semua kategori -> slot di satu kategori. `kunci` = kategori dari filter halaman (level atas dikunci). */
function KelengkapanDrill({ r, kunci, f }: { r: RingkasanBI; kunci: Kategori | null; f: FilterBI }) {
  const [pilih, setPilih] = useState<Kategori | null>(kunci);
  const baris = drillKelengkapan(r, pilih);
  return (
    <Card className="h-full">
      <CardHeader
        title={pilih ? `Kelengkapan slot ${pilih}` : "Kelengkapan per kategori"}
        action={
          <Ekspor
            nama={pilih ? `kelengkapan-slot-${pilih.toLowerCase()}` : "kelengkapan-kategori"}
            f={f}
            rows={() => baris.map((b) => ({ kode: b.kode, label: b.label, kapasitas: b.agg.kapasitas, terisi: b.agg.terisi, persen_terisi: b.persen, menunggu: b.agg.menunggu, revisi: b.agg.revisi, disetujui: b.agg.disetujui, median_usia_hari: b.agg.median_usia_hari ?? "" }))}
          />
        }
      />
      <DrillCrumbs crumbs={["Semua kategori", pilih ?? "Slot"]} level={pilih ? 1 : 0} minLevel={kunci ? 1 : 0} naik="Drill up" onPilih={(i) => i === 0 && setPilih(null)} />
      {!pilih ? (
        <BarList
          max={100}
          onPick={(k) => setPilih(k as Kategori)}
          items={baris.map((b) => ({ label: b.label, value: b.persen, display: `${fmtAngka(b.persen, 0)}%`, color: KAT_WARNA[b.kategori] }))}
        />
      ) : (
        <DataTable head={["Slot", "Terisi", "Menunggu", "Revisi", "Median usia", "Drill-through"]} minWidth={640}>
          {baris.map((b) => (
            <tr key={b.kode}>
              <Td className="font-medium">{b.label}</Td>
              <Td>
                {b.agg.terisi} / {b.agg.kapasitas} <span className="text-neutral-600">({fmtAngka(b.persen, 0)}%)</span>
              </Td>
              <Td>{b.agg.menunggu}</Td>
              <Td>{b.agg.revisi}</Td>
              <Td>{b.agg.median_usia_hari === null ? "-" : `${fmtAngka(b.agg.median_usia_hari, 0)} hari`}</Td>
              <Td>
                <Link className="text-primary-600 hover:underline" href={`/admin/arsip${queryFilter({ ...f, kategori: b.kategori })}`}>
                  Arsip {RUANG_DEMO}
                </Link>
              </Td>
            </tr>
          ))}
        </DataTable>
      )}
      <p className="mt-4 text-xs text-neutral-600">
        {kunci ? "Kategori mengikuti filter di atas. Reset filter untuk melihat semuanya. " : pilih ? "" : "Klik kategori untuk drill down ke slotnya. "}
        Persennya adalah slot terisi dibagi jumlah ruang kali jumlah slot, per {fmtTanggal(r.asof)}. {pilih && `Tautan Drill-through hanya membuka metadata ruang ${RUANG_DEMO}.`}
      </p>
    </Card>
  );
}

export default function RingkasanPage() {
  const { f, aktif, qs, ubah, reset } = useFilterBI();
  const s = useStats<StatsSystem>("system");
  const slot = useStats<StatsSlot>("slot");
  const w = useWaktuBI(f.kategori);
  const model = useStats<StatsModel>("model");
  if (s === undefined || slot === undefined || w === undefined) return <Loading />;
  if (!s || !slot || !w)
    return (
      <>
        <PageHeader title="Ringkasan Sistem" />
        <SeedMissing />
      </>
    );

  const r = ringkasBI(f, s, slot, w);
  const beda = r && perubahanBI(f, r, s, slot, w);
  const kel = r && trenKelengkapan(f, s, slot);
  const perHari = r && puncak(r.deret, f).pengajuan.per_hari;
  const cerita = `/admin/cerita${qs}`;
  const pilihan = (kunci: keyof FilterBI) => (e: React.ChangeEvent<HTMLSelectElement>) => ubah({ [kunci]: e.target.value || null });

  return (
    <>
      <PageHeader title="Ringkasan Sistem" subtitle={r ? `Data simulasi ${r.n_ruang} ruang keluarga per ${fmtWaktu(r.asof)} WIB` : ""} />
      <div className="space-y-4 pb-16">
        <Card className="flex flex-wrap items-end gap-3 !p-4">
          <div className="grid w-full grid-cols-2 gap-3 sm:flex-1 sm:grid-cols-4">
            <Select id="f-kategori" label="Kategori" value={f.kategori ?? ""} onChange={pilihan("kategori")}>
              <option value="">Semua</option>
              {KATEGORI.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
            <Select id="f-tahun" label="Tahun" value={f.tahun ?? ""} onChange={pilihan("tahun")}>
              <option value="">Semua</option>
              {tahunTersedia(s).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
            <Select id="f-kuartal" label="Kuartal" value={f.kuartal ?? ""} disabled={!f.tahun} onChange={pilihan("kuartal")}>
              <option value="">{f.tahun ? "Setahun" : "Pilih tahun dulu"}</option>
              {f.tahun && kuartalTersedia(s, f.tahun).map((q) => <option key={q}>{q}</option>)}
            </Select>
            <Select id="f-kelompok" label="Kelompok ruang" value={f.kelompok ?? ""} onChange={pilihan("kelompok")}>
              <option value="">Semua</option>
              {(s.kelompok_ruang ?? []).map((g) => (
                <option key={g.kelompok} value={g.kelompok}>
                  {g.kelompok} ({g.n_ruang} ruang)
                </option>
              ))}
            </Select>
          </div>
          <Button variant="ghost" className="px-3" disabled={!aktif} onClick={reset}>
            <LuRotateCcw className="size-4" /> Reset
          </Button>
          <Button
            variant="soft"
            disabled={!r}
            onClick={() =>
              r &&
              unduhCsv("ringkasan-sistem.csv", [
                { ukuran: "filter", nilai: labelFilter(f) },
                { ukuran: "posisi_per", nilai: r.asof },
                { ukuran: "ruang", nilai: r.n_ruang },
                { ukuran: "kelengkapan_persen", nilai: persen(r.status.terisi, r.status.kapasitas) },
                { ukuran: "versi_menunggu", nilai: menunggu(r) },
                { ukuran: "median_durasi_jam", nilai: r.durasi.median_jam ?? "" },
                { ukuran: "p90_durasi_jam", nilai: r.durasi.p90_jam ?? "" },
                ...drillKelengkapan(r, f.kategori).map((k) => ({ ukuran: `kelengkapan_${k.label}`, nilai: k.persen })),
                ...r.tren.labels.map((l, i) => ({ ukuran: `pengajuan_keputusan_${l}`, nilai: `${r.tren.pengajuan[i]}/${r.tren.keputusan[i]}` })),
              ])
            }
          >
            <LuDownload className="size-4" /> Ekspor
          </Button>
        </Card>

        {!r || !kel || !perHari ? (
          aktif ? (
            <Notice tone="warn">Kombinasi filter ini tidak ada di data. Klik &quot;Reset&quot;.</Notice>
          ) : (
            <SeedMissing />
          )
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 min-[75rem]:grid-cols-5">
              <Sorot id="ruang">
                <KpiCard icon={LuUsers} label="Ruang" value={r.n_ruang} note={f.kelompok ? `kelompok ${f.kelompok}` : "semua kelompok"} href={cerita} bantu="Data Storytelling" />
              </Sorot>
              <Sorot id="kelengkapan">
                <KpiCard
                  icon={LuChartPie}
                  label="Kelengkapan"
                  value={`${fmtAngka(persen(r.status.terisi, r.status.kapasitas), 0)}%`}
                  note={naikTurun(beda?.kelengkapan, " poin", beda?.dari) ?? `${r.status.terisi.toLocaleString("id-ID")} slot terisi`}
                  href={cerita}
                  bantu="Data Storytelling"
                />
              </Sorot>
              <Sorot id="menunggu">
                <KpiCard icon={LuInbox} label="Menunggu" value={menunggu(r)} note={naikTurun(beda?.menunggu, "", beda?.dari) ?? "pengajuan belum diputus"} href={cerita} bantu="Data Storytelling" />
              </Sorot>
              <Sorot id="durasi">
                <KpiCard
                  icon={LuClock}
                  label="Median durasi"
                  value={r.durasi.median_jam === null ? "-" : `${fmtAngka(r.durasi.median_jam)} jam`}
                  note={r.durasi.p90_jam === null ? "tidak ada keputusan" : (naikTurun(beda?.durasi, " jam", beda?.dari) ?? `p90 ${fmtAngka(r.durasi.p90_jam)} jam`)}
                  href={cerita}
                  bantu="Data Storytelling"
                />
              </Sorot>
              <KpiCard
                icon={LuGauge}
                label="R² XGBoost"
                value={model ? fmtAngka(model.xgboost.r2, 3) : model === null ? "-" : "…"}
                note={model ? "data uji, tidak ikut filter" : model === null ? "stats/model belum di-seed" : "memuat"}
                href={`/admin/analitik/evaluasi${qs}`}
                bantu="Evaluasi"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Sorot id="tren" className="lg:col-span-2">
                <Card className="h-full">
                  <CardHeader
                    title="Pengajuan dan keputusan"
                    action={<Ekspor nama="riwayat-kejadian" f={f} rows={() => r.deret.filter(([t]) => bulanDalamPeriode(t.slice(0, 7), f)).map(([tanggal, pengajuan, keputusan]) => ({ tanggal, pengajuan, keputusan }))} />}
                  />
                  {/* path drill direset bila filter periode (akar) berubah */}
                  <DrillChart key={`${f.tahun}-${f.kuartal}`} harian={r.deret} akar={[f.tahun, f.kuartal].filter((x): x is string => !!x)} detail={(j) => `/admin/detail${queryFilter(f, j.length ? `waktu=${j.join(".")}` : "")}`} />
                </Card>
              </Sorot>
              <Card>
                <CardHeader title="Status slot" action={<Ekspor nama="status-slot" f={f} rows={() => (["disetujui", "menunggu", "revisi", "kosong"] as const).map((status) => ({ status, slot: r.status[status] }))} />} />
                <DonatBagian
                  judul="Status slot"
                  tengah={r.status.kapasitas.toLocaleString("id-ID")}
                  ket="slot"
                  items={[
                    { label: "Disetujui", value: r.status.disetujui, color: "var(--color-accent-green)" },
                    { label: "Menunggu", value: r.status.menunggu, color: "var(--color-accent-yellow)" },
                    { label: "Revisi", value: r.status.revisi, color: "var(--color-accent-orange)" },
                    { label: "Kosong", value: r.status.kosong, color: "var(--color-neutral-200)" },
                  ]}
                />
              </Card>

              <Sorot id="kelengkapan-drill" className="lg:col-span-2">
                <KelengkapanDrill key={f.kategori ?? ""} r={r} kunci={f.kategori} f={f} />
              </Sorot>
              <Sorot id="usia">
                <Card className="h-full">
                  <CardHeader title="Usia pembaruan" action={<Ekspor nama="usia-pembaruan" f={f} rows={() => USIA.map((u) => ({ usia: USIA_LABEL[u], arsip: r.status.usia[u], persen: persen(r.status.usia[u], r.status.terisi) }))} />} />
                  <BarList
                    max={100}
                    items={USIA.map((u) => ({ label: USIA_LABEL[u], value: persen(r.status.usia[u], r.status.terisi), display: `${fmtAngka(persen(r.status.usia[u], r.status.terisi))}%`, color: USIA_WARNA[u] }))}
                  />
                  <p className="mt-4 text-xs text-neutral-600">
                    Dari {r.status.terisi.toLocaleString("id-ID")} arsip terisi, median {r.status.median_usia_hari ?? "-"} hari.
                  </p>
                </Card>
              </Sorot>

              <Card className="lg:col-span-2">
                <CardHeader title="Kelengkapan per akhir kuartal (%)" action={<Ekspor nama="kelengkapan-kuartal" f={f} rows={() => kel.labels.map((kuartal, i) => ({ kuartal, ...Object.fromEntries(kel.deret.map((d) => [d.kategori, d.nilai[i]])) }))} />} />
                <LineChart judul="Kelengkapan per akhir kuartal dalam persen" labels={kel.labels} series={kel.deret.map((d) => ({ name: d.kategori, color: `var(--color-${d.kategori.toLowerCase()})`, values: d.nilai }))} />
              </Card>
              <Card>
                <CardHeader title="Pengajuan per hari" action={<Ekspor nama="pengajuan-per-hari" f={f} rows={() => SENIN_DULU.map((hari) => ({ hari, pengajuan: perHari[hari] ?? 0 }))} />} />
                <Kolom judul="Pengajuan per hari" seri={[{ nama: "Pengajuan", color: "var(--color-primary-500)" }]} data={SENIN_DULU.map((h) => ({ label: h.slice(0, 3), nilai: [perHari[h] ?? 0] }))} />
              </Card>

              <Sorot id="antrean">
                <Card className="h-full">
                  <CardHeader
                    title="Antrean menunggu"
                    action={<Ekspor nama="antrean-menunggu" f={f} rows={() => Object.entries(r.antreanKategori).map(([kategori, a]) => ({ kategori, ...Object.fromEntries(USIA.map((u) => [`usia_${u}`, a[u]])), total: USIA.reduce((x, u) => x + a[u], 0) }))} />}
                  />
                  <Kolom judul="Antrean menunggu per kategori dan lama tunggu" seri={USIA.map((u) => ({ nama: USIA_LABEL[u], color: WARNA_USIA[u] }))} data={Object.entries(r.antreanKategori).map(([label, a]) => ({ label, nilai: USIA.map((u) => a[u]) }))} />
                </Card>
              </Sorot>
              <Card>
                <CardHeader
                  title="Durasi (jam)"
                  action={
                    <Ekspor
                      nama="durasi-keputusan"
                      f={f}
                      rows={() => [
                        ...Object.entries(r.durasi.histogram).map(([b, n]) => ({ bagian: "histogram", kunci: `${b} jam`, nilai: n })),
                        { bagian: "ringkas", kunci: "median_jam", nilai: r.durasi.median_jam ?? "" },
                        { bagian: "ringkas", kunci: "p90_jam", nilai: r.durasi.p90_jam ?? "" },
                        { bagian: "ringkas", kunci: "n_keputusan_sah", nilai: r.durasi.n },
                        { bagian: "ringkas", kunci: "karantina_anomali", nilai: r.durasi.karantina },
                        ...Object.entries(r.durasiKategori).map(([k, d]) => ({ bagian: "median_per_kategori", kunci: k, nilai: d.median_jam ?? "" })),
                      ]}
                    />
                  }
                />
                <Kolom judul="Histogram durasi keputusan dalam jam" seri={[{ nama: "Keputusan", color: "var(--color-primary-500)" }]} data={Object.entries(r.durasi.histogram).map(([label, n]) => ({ label, nilai: [n] }))} />
              </Card>
              <Sorot id="sebaran">
                <Card className="h-full">
                  <CardHeader
                    title="Sebaran ruang"
                    action={r.sebaran && <Ekspor nama="sebaran-kelengkapan" f={f} rows={() => Object.entries(r.sebaran!).filter(([k]) => !f.kategori || k === f.kategori || k === "Semua").map(([kategori, x]) => ({ kategori, ...x }))} />}
                  />
                  {r.sebaran ? (
                    <Kolom judul="Jumlah ruang menurut persen slot terisi" seri={[{ nama: "Ruang", color: "var(--color-primary-500)" }]} data={SEBARAN.map((x) => ({ label: `${x}%`, nilai: [r.sebaran![f.kategori ?? "Semua"][x]] }))} />
                  ) : (
                    <Notice tone="warn">Data sebaran belum ada di stats. Jalankan ulang prepare-data lalu seed.</Notice>
                  )}
                </Card>
              </Sorot>
            </div>
          </>
        )}

        <RumusDax />
        <TentangData s={s} r={r} />
      </div>
      <Link href={`/admin/asisten${qs}`} title="Tanya Fami" aria-label="Tanya Fami, chatbot BI" className="fixed right-4 bottom-4 z-20 grid size-12 place-items-center rounded-full bg-primary-500 text-white shadow-lg hover:bg-primary-600">
        <LuBot className="size-6" aria-hidden />
      </Link>
    </>
  );
}
