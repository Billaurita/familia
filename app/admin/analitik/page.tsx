"use client";

import Link from "next/link";
import { useState } from "react";
import { LuChevronRight } from "react-icons/lu";
import { Badge } from "@/components/Badge";
import { Card, CardHeader } from "@/components/Card";
import { Dendrogram, Scatter } from "@/components/Charts";
import { Chip, ChipRow } from "@/components/Chip";
import { DataTable, Td } from "@/components/DataTable";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { SeedMissing } from "@/components/SeedMissing";
import { fiturFrasa, kemiripan } from "@/controllers/nlpBI";
import { useFilterBI } from "@/controllers/useFilterBI";
import { useStats } from "@/controllers/useStats";
import { fmtAngka } from "@/lib/format";
import type { Metrik, StatsCluster, StatsModel, StatsNlp } from "@/models/statsTypes";

type Tab = "model" | "cluster" | "nlp";

function MetrikCard({ label, k, m, satuan = "", lebihKecil = true, href }: { label: string; k: keyof Metrik; m: StatsModel; satuan?: string; lebihKecil?: boolean; href?: string }) {
  const x = m.xgboost[k], b = m.median[k];
  const baik = lebihKecil ? x < b : x > b;
  const selisih = lebihKecil && b ? `${Math.round((100 * (x - b)) / b)}%` : `${x > b ? "+" : ""}${fmtAngka(x - b, 2)}`;
  const isi = (
    <>
      <p className="flex items-center justify-between text-xs font-semibold text-neutral-600">
        {label} {href && <LuChevronRight className="size-4 text-primary-500" aria-hidden />}
      </p>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="text-[28px] font-bold text-primary-600">
          {fmtAngka(x, k === "r2" ? 2 : 1)}
          {satuan}
        </span>
        <span className="text-xs text-neutral-600">XGBoost</span>
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
        Median: {fmtAngka(b, 2)}
        {satuan} <Badge tone={baik ? "approved" : "revision"}>{baik ? selisih : "lebih buruk"}</Badge>
      </p>
      {href && <p className="mt-2 text-xs font-medium text-primary-600">Lihat evaluasi</p>}
    </>
  );
  return href ? (
    <Link href={href} aria-label={`${label}: lihat evaluasi model`} className="block rounded-[20px] bg-white p-5 shadow-card transition hover:ring-2 hover:ring-primary-200">
      {isi}
    </Link>
  ) : (
    <div className="rounded-[20px] bg-white p-5 shadow-card">{isi}</div>
  );
}

/** Kalkulator kemiripan dua frasa catatan proses: BoW unigram vs TF-IDF unigram+bigram, IDF dari stats/nlp. */
function KalkulatorNlp({ n }: { n: StatsNlp }) {
  const [a, setA] = useState("sudah sesuai");
  const [b, setB] = useState("belum sesuai");
  const k = n.idf ? kemiripan(a, b, n.idf) : null;
  const fa = n.idf ? fiturFrasa(a, n.idf) : null, fb = n.idf ? fiturFrasa(b, n.idf) : null;
  return (
    <Card>
      <CardHeader title="Coba dua frasa" />
      <div className="grid gap-3 sm:grid-cols-2">
        {([["Frasa A", a, setA], ["Frasa B", b, setB]] as const).map(([l, v, set]) => (
          <label key={l} className="text-xs font-semibold text-neutral-600">
            {l}
            <input value={v} onChange={(e) => set(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm font-normal text-neutral-900" />
          </label>
        ))}
      </div>
      {k ? (
        <>
          <ul className="mt-4 space-y-2 text-sm" aria-live="polite">
            <li className="flex justify-between rounded-xl bg-revision-bg px-4 py-3">
              Bag of Words (unigram) <b>{fmtAngka(k.bow, 3)}</b>
            </li>
            <li className="flex justify-between rounded-xl bg-approved-bg px-4 py-3">
              TF-IDF (unigram + bigram) <b>{fmtAngka(k.tfidf, 3)}</b>
            </li>
          </ul>
          <p className="mt-3 text-xs text-neutral-600">
            Fitur yang dikenali di A: {fa!.tfidf.join(", ") || "tidak ada"}. Di B: {fb!.tfidf.join(", ") || "tidak ada"}. Kata yang tidak pernah muncul di catatan proses diabaikan.
          </p>
        </>
      ) : (
        <div className="mt-4">
          <Notice tone="warn">Kalkulator belum bisa dipakai karena IDF belum ada di stats/nlp. Jalankan ulang prepare-data lalu seed. Pasangan contoh di bawah tetap bisa dilihat.</Notice>
        </div>
      )}
      <p className="mt-3 text-xs text-neutral-600">
        <b>Mengapa TF-IDF bigram lebih baik untuk negasi?</b> BoW unigram membaca kata satu per satu. &quot;Sudah sesuai&quot; dan &quot;belum sesuai&quot; sama-sama memuat &quot;sesuai&quot;, jadi keduanya tampak mirip padahal artinya berlawanan. Bigram menghitung &quot;sudah sesuai&quot; dan &quot;belum sesuai&quot; sebagai dua fitur berbeda, dan IDF memberi bobot lebih besar pada fitur yang jarang muncul. Kemiripannya pun turun. Kalkulator ini berjalan di browser: kata minimal 2 huruf, tf mentah dikali IDF, lalu kemiripan kosinus.
      </p>
      {n.contoh && (
        <div className="mt-4">
          <h3 className="mb-2 text-xs font-semibold text-neutral-600">Pasangan contoh (dihitung di Python)</h3>
          <DataTable head={["Frasa A", "Frasa B", "BoW", "TF-IDF"]} minWidth={480}>
            {n.contoh.map((c) => (
              <tr key={c.a + c.b}>
                <Td>{c.a}</Td>
                <Td>{c.b}</Td>
                <Td>{fmtAngka(c.bow, 3)}</Td>
                <Td>{fmtAngka(c.tfidf, 3)}</Td>
              </tr>
            ))}
          </DataTable>
        </div>
      )}
    </Card>
  );
}

export default function AnalitikPage() {
  const [tab, setTab] = useState<Tab>("model");
  const { qs } = useFilterBI();
  const evaluasi = `/admin/analitik/evaluasi${qs}`;
  const m = useStats<StatsModel>("model");
  const c = useStats<StatsCluster>("cluster");
  const n = useStats<StatsNlp>("nlp");
  if (m === undefined || c === undefined || n === undefined) return <Loading />;

  return (
    <>
      <PageHeader title="Analitik & Model" subtitle="Prediksi jam menuju keputusan pertama, clustering profil ruang, dan NLP catatan proses" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChipRow>
          <Chip active={tab === "model"} onClick={() => setTab("model")}>
            Prediksi durasi
          </Chip>
          <Chip active={tab === "cluster"} onClick={() => setTab("cluster")}>
            Clustering ruang
          </Chip>
          <Chip active={tab === "nlp"} onClick={() => setTab("nlp")}>
            NLP catatan proses
          </Chip>
        </ChipRow>
        <Badge tone="pending">Hanya analisis, tidak memutuskan apa pun</Badge>
      </div>

      {!m || !c || !n ? (
        <div className="mt-6">
          <SeedMissing />
        </div>
      ) : tab === "model" ? (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
            <MetrikCard label="MAE" k="mae" m={m} satuan=" jam" href={evaluasi} />
            <MetrikCard label="RMSE" k="rmse" m={m} satuan=" jam" />
            <MetrikCard label="MAPE" k="mape" m={m} satuan="%" />
            <MetrikCard label="R²" k="r2" m={m} lebihKecil={false} href={evaluasi} />
          </div>
          <div className="grid gap-6 xl:grid-cols-[1fr_332px]">
            <Card>
              <CardHeader title="Aktual vs prediksi (baris uji yang sama)" />
              <Scatter points={m.scatter} />
              <p className="mt-3 text-xs text-neutral-600">
                Makin dekat titik ke garis oranye, makin tepat prediksinya. Ditampilkan {m.scatter.length} dari {m.n_uji} baris uji.
              </p>
            </Card>
            <div className="space-y-6">
              <div className="rounded-[20px] bg-primary-500 p-5 text-white">
                <h2 className="text-lg font-semibold">Artinya apa?</h2>
                <p className="mt-2 text-sm opacity-95">
                  Prediksi XGBoost rata-rata meleset {fmtAngka(m.xgboost.mae)} jam dari waktu keputusan sebenarnya. Itu {fmtAngka(m.median.mae - m.xgboost.mae)} jam lebih dekat daripada selalu menebak median data latih ({fmtAngka(m.median_latih)} jam).
                </p>
              </div>
              <Card>
                <CardHeader title="Pembagian data" />
                <ul className="space-y-3 text-sm">
                  <li className="border-l-4 border-primary-500 pl-3">
                    <b>Latih</b>
                    <span className="block text-xs text-neutral-600">{m.n_latih.toLocaleString("id-ID")} keputusan sebelum Sep 2026</span>
                  </li>
                  <li className="border-l-4 border-accent-green pl-3">
                    <b>Uji</b>
                    <span className="block text-xs text-neutral-600">{m.n_uji} pengajuan Sep sampai Nov yang diputus sebelum Des</span>
                  </li>
                  <li className="border-l-4 border-accent-yellow pl-3">
                    <b>Demo</b>
                    <span className="block text-xs text-neutral-600">{m.n_demo_desember} pengajuan Desember, dipisahkan</span>
                  </li>
                </ul>
              </Card>
              <Card>
                <CardHeader title="Galat terbesar" />
                <p className="text-sm text-neutral-600">
                  {m.galat_terbesar.id_versi}: aktual {fmtAngka(m.galat_terbesar.aktual)} jam, prediksi {fmtAngka(m.galat_terbesar.prediksi)} jam (selisih{" "}
                  {fmtAngka(Math.abs(m.galat_terbesar.aktual - m.galat_terbesar.prediksi))} jam).
                </p>
                <p className="mt-2 text-xs text-neutral-600">Fitur (diketahui saat diajukan): {m.fitur.join(", ")}.</p>
              </Card>
            </div>
          </div>
          <Card>
            <CardHeader title={`Prediksi ${m.n_demo_desember} pengajuan Desember (data demo)`} />
            {!m.prediksi_desember ? (
              <Notice tone="warn">Prediksi per versi belum ada di stats/model. Jalankan ulang prepare-data lalu seed.</Notice>
            ) : (
              <>
                <p className="mb-3 text-sm text-neutral-600">
                  {m.prediksi_desember.filter((x) => x.status === "Menunggu").length} menunggu dan{" "}
                  {m.prediksi_desember.filter((x) => x.status === "Diputuskan").length} sudah diputuskan. Yang masih menunggu belum punya nilai aktual.
                </p>
                <div className="max-h-[480px] overflow-y-auto rounded-[20px]">
                  <DataTable head={["id_versi", "Prediksi (jam)", "Status", "Aktual (jam)"]} minWidth={480}>
                    {m.prediksi_desember.map((x) => (
                      <tr key={x.id_versi}>
                        <Td className="font-semibold">{x.id_versi}</Td>
                        <Td>{fmtAngka(x.prediksi_jam)}</Td>
                        <Td>
                          <Badge tone={x.status === "Menunggu" ? "pending" : "approved"}>{x.status === "Menunggu" ? "Menunggu" : "Sudah diputuskan"}</Badge>
                        </Td>
                        <Td className={x.aktual_jam === null ? "text-neutral-600 italic" : ""}>
                          {x.aktual_jam !== null ? fmtAngka(x.aktual_jam) : x.status === "Menunggu" ? "belum ada" : "anomali (dikarantina)"}
                        </Td>
                      </tr>
                    ))}
                  </DataTable>
                </div>
                <p className="mt-3 text-xs text-neutral-600">Tabel ini tidak memuat ruang, slot, atau isi arsip.</p>
              </>
            )}
          </Card>
        </div>
      ) : tab === "cluster" ? (
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader title="Dendrogram Ward (12 penggabungan terakhir)" />
            <Dendrogram icoord={c.dendrogram.icoord} dcoord={c.dendrogram.dcoord} cut={c.tinggi_potong} />
            <p className="mt-3 text-sm text-neutral-600">
              Garis oranye memotong dendrogram di jarak {fmtAngka(c.tinggi_potong, 2)} dan menghasilkan {c.k} kelompok. {c.alasan}
            </p>
            <p className="mt-2 text-xs text-neutral-600">Fitur yang dipakai: proporsi slot terisi, proporsi arsip yang masih menunggu, dan median usia.</p>
            <ul className="mt-4 space-y-2 rounded-2xl bg-neutral-50 p-4 text-sm">
              <li>
                <b>Standardisasi fitur.</b> Setiap nilai dikurangi rata-rata lalu dibagi simpangan baku semua ruang (skor-z). Tanpa langkah ini, usia yang angkanya ratusan hari akan mengalahkan proporsi yang hanya 0 sampai 1.
              </li>
              <li>
                <b>Metode Ward.</b> Setiap ruang mulai sebagai kelompok sendiri. Di tiap langkah, dua kelompok digabung kalau gabungannya paling sedikit menambah jumlah kuadrat jarak ke pusat kelompok.
              </li>
              <li>
                <b>Batas potong.</b> Jumlah kelompok dicoba dari 2 sampai 6, lalu dipilih yang celah jarak penggabungannya paling besar. Garis potong ada di tengah celah itu ({fmtAngka(c.tinggi_potong, 2)}), hasilnya {c.k} kelompok. Kalau digabung lagi, kelompok yang jauh berbeda akan menyatu.
              </li>
            </ul>
          </Card>
          <div className="space-y-4">
            <DataTable head={["Kelompok", "Jumlah ruang", "% terisi", "% menunggu", "Median usia"]} minWidth={480}>
              {c.kelompok.map((g) => (
                <tr key={g.kelompok}>
                  <Td className="font-semibold">
                    K{g.kelompok} {g.kelompok === c.kelompok_demo && <Badge>R-DEMO</Badge>}
                  </Td>
                  <Td>{g.n_ruang}</Td>
                  <Td>{g.terisi_persen}%</Td>
                  <Td>{g.menunggu_persen}%</Td>
                  <Td>{g.median_usia_hari} hari</Td>
                </tr>
              ))}
            </DataTable>
            <p className="text-xs text-neutral-600">Tabel ini hanya memuat ringkasan kelompok, tanpa rincian tiap keluarga.</p>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <KalkulatorNlp n={n} />
          <Card>
            <CardHeader title="Frasa bernegasi" />
            <p className="text-sm">
              Kemiripan kosinus &quot;{n.pasangan[0]}&quot; vs &quot;{n.pasangan[1]}&quot;:
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex justify-between rounded-xl bg-revision-bg px-4 py-3">
                Bag of Words (unigram) <b>{fmtAngka(n.kemiripan_bow_unigram, 2)}</b>
              </li>
              <li className="flex justify-between rounded-xl bg-approved-bg px-4 py-3">
                TF-IDF (unigram + bigram) <b>{fmtAngka(n.kemiripan_tfidf_bigram, 2)}</b>
              </li>
            </ul>
            <p className="mt-3 text-xs text-neutral-600">{n.catatan}</p>
          </Card>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <DataTable head={["Token (BoW)", "Frekuensi"]} minWidth={240}>
              {n.top_bow.map(([w, f]) => (
                <tr key={w}>
                  <Td>{w}</Td>
                  <Td>{f}</Td>
                </tr>
              ))}
            </DataTable>
            <DataTable head={["Fitur langka (IDF)", "IDF"]} minWidth={240}>
              {n.top_idf.map(([w, f]) => (
                <tr key={w}>
                  <Td>{w}</Td>
                  <Td>{fmtAngka(f, 2)}</Td>
                </tr>
              ))}
            </DataTable>
          </div>
        </div>
      )}
    </>
  );
}
