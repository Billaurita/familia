"use client";

import Link from "next/link";
import { useState } from "react";
import { LuArrowRight, LuChartPie, LuChevronDown, LuClock, LuFilePlus, LuInbox, LuLightbulb, LuUsers } from "react-icons/lu";
import { Badge, StatusBadge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card, CardHeader } from "@/components/Card";
import { LineChart } from "@/components/Charts";
import { DataTable, Td } from "@/components/DataTable";
import { KpiCard } from "@/components/KpiCard";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { SeedMissing } from "@/components/SeedMissing";
import { daftarArsip, durasiVersi, RUANG_DEMO, statusVersi, teksElemen } from "@/controllers/arsipBI";
import { peragaanKeputusan, temuanAntrean, type KeputusanBaru } from "@/controllers/ceritaBI";
import { labelFilter, queryFilter, ringkasBI, USIA } from "@/controllers/filterBI";
import { RuangProvider, useRuang } from "@/controllers/RuangProvider";
import { useFilterBI, useWaktuBI } from "@/controllers/useFilterBI";
import { useStats } from "@/controllers/useStats";
import { fmtAngka, fmtTanggal, fmtWaktu } from "@/lib/format";
import type { StatsSlot, StatsSystem } from "@/models/statsTypes";

const PILIHAN: KeputusanBaru[] = ["Disetujui", "Revisi", "Belum diputus"];
const pilihCls = "h-10 rounded-full border border-neutral-200 bg-white px-4 text-sm";

function Lipat({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <details className="group/lipat">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-[20px] bg-white px-5 py-4 shadow-card hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
        <h2 className="text-lg font-semibold">{judul}</h2>
        <LuChevronDown className="size-5 shrink-0 text-neutral-600 transition-transform group-open/lipat:rotate-180" aria-hidden />
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

function TemuanUtama() {
  const { f, qs } = useFilterBI();
  const s = useStats<StatsSystem>("system");
  if (s === undefined) return <Loading />;
  if (!s) return <SeedMissing />;
  const t = temuanAntrean(f, s);
  if (!t) return <Notice tone="warn">Kombinasi filter ini tidak ada di data agregat. Ubah filter di Ringkasan Sistem.</Notice>;
  return (
    <Card className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-primary-600">{labelFilter(f)}</span>
          <Link className="text-sm text-primary-600 underline" href={`/admin${qs}`}>
            Ubah filter di Ringkasan Sistem
          </Link>
        </div>
        <h2 className="text-2xl leading-snug font-bold">{t.judul}.</h2>
      </div>
      <figure>
        <figcaption className="mb-1 text-sm font-semibold">Pengajuan menunggu keputusan per akhir kuartal (jumlah versi)</figcaption>
        <LineChart
          judul="Pengajuan menunggu keputusan per akhir kuartal"
          labels={t.titik.map((x) => x.label)}
          series={[
            { name: "Semua yang menunggu", color: "var(--color-primary-500)", values: t.titik.map((x) => x.total) },
            { name: "Menunggu > 90 hari", color: "var(--color-revision)", values: t.titik.map((x) => x.lama) },
          ]}
        />
        <p className="mt-2 text-xs text-neutral-600">Jumlah antrean di akhir tiap kuartal. Titik terakhir diambil per {fmtTanggal(t.titik[t.titik.length - 1].asof)}.</p>
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-primary-600">Lihat angka dalam tabel</summary>
          <DataTable head={["Kuartal", "Semua yang menunggu", "Menunggu > 90 hari"]} minWidth={360}>
            {t.titik.map((x) => (
              <tr key={x.label}>
                <Td>{x.label}</Td>
                <Td>{x.total}</Td>
                <Td>{x.lama}</Td>
              </tr>
            ))}
          </DataTable>
        </details>
      </figure>
      <div>
        <h3 className="mb-1 font-semibold">Apa artinya bagi pengelola</h3>
        <p className="max-w-[75ch] text-sm leading-relaxed text-neutral-600">
          {!t.total ? (
            <>Per {fmtTanggal(t.asof)}, semua pengajuan dalam filter ini sudah diputus.</>
          ) : (
            <>
              {t.medianJam !== null && <>Separuh keputusan selesai dalam {fmtAngka(t.medianJam)} jam atau kurang. </>}
              {t.lama > 0 && (
                <>
                  Dari {t.total} versi yang menunggu, {t.lama} sudah lewat 90 hari dan kemungkinan terlewat.{" "}
                </>
              )}
              Keluarga yang mengajukannya belum tahu apakah arsip mereka diterima atau perlu diperbaiki.
              {t.kelompok && (
                <>
                  {" "}
                  Kelompok ruang {t.kelompok.nama} menyumbang paling banyak, yaitu {t.kelompok.n} dari {t.lama || t.total} versi{t.lama > 0 && " yang lewat 90 hari"}.
                </>
              )}
            </>
          )}
        </p>
      </div>
      <div className="flex items-start gap-3 rounded-2xl bg-primary-50 p-4 text-primary-900">
        <LuLightbulb className="mt-0.5 size-5 shrink-0 text-primary-600" aria-hidden />
        <div>
          <h3 className="font-semibold">Rekomendasi</h3>
          <p className="mt-1 text-sm">{t.rekomendasi}</p>
        </div>
      </div>
    </Card>
  );
}

function AngkaUtama() {
  const { f, qs } = useFilterBI();
  const s = useStats<StatsSystem>("system");
  const slot = useStats<StatsSlot>("slot");
  const w = useWaktuBI(f.kategori);
  if (s === undefined || slot === undefined || w === undefined) return <Loading />;
  if (!s || !slot || !w) return <SeedMissing />;
  const r = ringkasBI(f, s, slot, w);
  return (
    <>
      <Badge>{labelFilter(f)}</Badge>
      {!r ? (
        <Notice tone="warn">Kombinasi filter ini tidak ada di data agregat. Ubah filter di Ringkasan Sistem.</Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
            <KpiCard icon={LuUsers} label="Ruang aktif (dalam cakupan)" value={r.n_ruang} note={f.kelompok ? `kelompok ${f.kelompok}` : "semua ruang simulasi"} />
            <KpiCard
              icon={LuChartPie}
              label="Kelengkapan"
              value={`${fmtAngka(r.status.kapasitas ? Math.round((1000 * r.status.terisi) / r.status.kapasitas) / 10 : 0, 0)}%`}
              note={`${r.status.terisi.toLocaleString("id-ID")} dari ${r.status.kapasitas.toLocaleString("id-ID")} slot`}
            />
            <KpiCard icon={LuInbox} label="Antrean menunggu" value={USIA.reduce((a, u) => a + r.antrean[u], 0)} note={`belum diputus per ${fmtTanggal(r.asof)}`} />
            <KpiCard
              icon={LuClock}
              label="Median durasi keputusan"
              value={r.durasi.median_jam === null ? "-" : `${fmtAngka(r.durasi.median_jam)} jam`}
              note={r.durasi.p90_jam === null ? "tidak ada keputusan di periode ini" : `p90 ${fmtAngka(r.durasi.p90_jam)} jam`}
            />
          </div>
          <p className="text-sm text-neutral-600">
            Agregat anonim per {fmtWaktu(r.asof)} WIB.{" "}
            <Link className="text-primary-600 underline" href={`/admin${qs}`}>
              Lihat rinciannya di Ringkasan Sistem
            </Link>
            .
          </p>
        </>
      )}
    </>
  );
}

function SatuKasus() {
  const { qsPenuh, ubahParam } = useFilterBI();
  const { data } = useRuang();
  const ada = data.posisi.filter((p) => p.arsip && p.terkini);
  const dipilih = new URLSearchParams(qsPenuh).get("arsip");
  const p = ada.find((x) => x.arsip!.id_arsip === dipilih) ?? ada.find((x) => x.arsip!.id_arsip === data.antrean[0]?.arsip.id_arsip) ?? ada[0];
  if (!p) return <Notice>Belum ada arsip di {RUANG_DEMO}.</Notice>;
  const id = p.arsip!.id_arsip;
  const linimasa = [...p.riwayat].reverse(); // versi tertua dulu
  return (
    <>
      <div>
        <select aria-label="Pilih id_arsip" value={id} onChange={(e) => ubahParam("arsip", e.target.value)} className={pilihCls}>
          {ada.map((x) => (
            <option key={x.arsip!.id_arsip} value={x.arsip!.id_arsip}>
              {x.arsip!.id_arsip}: {x.slot.id_slot} {x.slot.nama} ({x.status})
            </option>
          ))}
        </select>
      </div>
      <Card>
        <p className="mb-4 text-sm text-neutral-600">
          {id}, {p.slot.kategori} › {p.slot.id_slot} {p.slot.nama}. Ada {p.riwayat.length} versi, usia {p.usia} hari, status terkini <StatusBadge status={p.status} />
        </p>
        <ol className="relative space-y-5 border-l-2 border-primary-100 pl-6">
          {linimasa.map((r) => {
            const du = durasiVersi(r);
            return (
              <li key={r.v.id_versi}>
                <span className="absolute -left-[9px] mt-1 size-4 rounded-full border-2 border-white bg-primary-500" aria-hidden />
                <p className="text-sm font-semibold">
                  v{r.v.versi_ke} diajukan {fmtWaktu(r.v.waktu_ubah)} WIB
                </p>
                <p className="text-xs text-neutral-600">
                  {r.v.id_versi}, jumlah_elemen {teksElemen(r.v.jumlah_elemen)}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  <StatusBadge status={statusVersi(r)} />
                  {r.cek ? (
                    <>
                      diputus {fmtWaktu(r.cek.waktu_putus)} WIB,{" "}
                      {du.anomali ? <Badge tone="danger">durasi anomali, tidak dihitung</Badge> : <span>durasi {fmtAngka(du.jam!)} jam</span>}
                      {r.cek.catatan_proses && <span className="text-neutral-600">“{r.cek.catatan_proses}”</span>}
                    </>
                  ) : (
                    <span className="text-neutral-600">belum diputus</span>
                  )}
                </p>
              </li>
            );
          })}
        </ol>
        <Button variant="soft" className="mt-5 h-9" href={`/admin/arsip/${id}${qsPenuh}`}>
          Detail {id} <LuArrowRight className="size-4" />
        </Button>
      </Card>
    </>
  );
}

function Saran() {
  const { f } = useFilterBI();
  const { data } = useRuang();
  const d = daftarArsip(data, f.kategori, null);
  const ke = (anchor: string) => `/admin/arsip${queryFilter(f)}#${anchor}`;
  const items = [
    { icon: LuFilePlus, judul: "Minta arsip yang belum ada", n: d.kosong.length, satuan: "slot kosong", ket: d.kosong.map((p) => p.slot.id_slot).join(", "), href: ke("kosong") },
    { icon: LuInbox, judul: "Periksa pengajuan", n: d.antrean.length, satuan: "versi menunggu", ket: d.antrean.map((a) => `${a.arsip.id_arsip} (${a.hari} hari)`).join(", "), href: ke("antrean") },
    { icon: LuClock, judul: "Tinjau arsip lama", n: d.tinjau.length, satuan: "arsip > 90 hari", ket: d.tinjau.map((p) => `${p.arsip!.id_arsip} (${p.usia} hari)`).join(", "), href: ke("tindakan") },
  ];
  return (
    <>
      <div className="grid gap-6 md:grid-cols-3">
        {items.map(({ icon: Icon, judul, n, satuan, ket, href }) => (
          <Card key={judul}>
            <div className="mb-2 flex items-center gap-3">
              <Icon className="size-5 text-primary-500" />
              <h3 className="flex-1 font-semibold">{judul}</h3>
            </div>
            <p className="text-3xl font-semibold">
              {n} <span className="text-sm font-normal text-neutral-600">{satuan}</span>
            </p>
            <p className="mt-2 min-h-8 text-xs text-neutral-600">{ket || "Tidak ada."}</p>
            <Link href={href} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:underline">
              Buka di Daftar Arsip <LuArrowRight className="size-4" />
            </Link>
          </Card>
        ))}
      </div>
      {f.kategori && <p className="text-xs text-neutral-600">Disaring kategori {f.kategori} dari filter aktif.</p>}
    </>
  );
}

/** Peragaan: ubah satu keputusan pemeriksaan di memori, lalu bandingkan indikator R-DEMO sebelum dan sesudah. */
function Peragaan() {
  const { data, arsip, pengajuan, pemeriksaan } = useRuang();
  const [now] = useState(() => new Date());
  const versi = data.posisi.flatMap((p) => p.riwayat.map((r) => ({ r, p })));
  const [idv, setIdv] = useState(data.antrean[0]?.v.id_versi ?? versi[0]?.r.v.id_versi ?? "");
  const [baru, setBaru] = useState<KeputusanBaru>("Disetujui");
  const hasil = idv ? peragaanKeputusan(arsip, pengajuan, pemeriksaan, idv, baru, now) : null;
  const berubah = hasil?.indikator.filter((x) => x.berubah) ?? [];
  const tetap = hasil?.indikator.filter((x) => !x.berubah) ?? [];
  return (
    <Card>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span>Jika keputusan versi</span>
          <select aria-label="Versi yang diubah" value={idv} onChange={(e) => setIdv(e.target.value)} className={pilihCls}>
            {versi.map(({ r, p }) => (
              <option key={r.v.id_versi} value={r.v.id_versi}>
                {r.v.id_versi}: {p.arsip!.id_arsip} v{r.v.versi_ke} ({r.cek?.keputusan ?? "Menunggu"})
              </option>
            ))}
          </select>
          <span>diubah menjadi</span>
          <select aria-label="Keputusan baru" value={baru} onChange={(e) => setBaru(e.target.value as KeputusanBaru)} className={pilihCls}>
            {PILIHAN.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {hasil && (
          <>
            <p className="mt-3 text-sm text-neutral-600">
              Dari <b>{hasil.dari}</b> menjadi <b>{baru}</b>
              {hasil.dari === "Belum diputus" && baru !== "Belum diputus" ? ` (diputus ${fmtWaktu(now.toISOString())} WIB)` : ""}. Hitungannya hanya terjadi di browser, data {RUANG_DEMO} di Firestore tidak berubah.
            </p>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              {(
                [
                  ["Berubah", berubah, "bg-pending-bg"],
                  ["Tetap", tetap, "bg-neutral-50"],
                ] as const
              ).map(([judul, xs, bg]) => (
                <div key={judul}>
                  <CardHeader title={`${judul} (${xs.length})`} />
                  <ul className="space-y-2 text-sm">
                    {xs.map((x) => (
                      <li key={x.label} className={`flex justify-between gap-3 rounded-xl px-3 py-2 ${bg}`}>
                        <span>{x.label}</span>
                        <b className="text-right">{x.berubah ? `${x.sebelum} menjadi ${x.sesudah}` : x.sebelum}</b>
                      </li>
                    ))}
                    {!xs.length && <li className="text-neutral-600">Tidak ada.</li>}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-neutral-600">
              Mengubah keputusan memengaruhi status versi, antrean, dan durasi. Kelengkapan slot dan usia pembaruan tetap karena dihitung dari pengajuan.
            </p>
          </>
        )}
    </Card>
  );
}

function Cerita() {
  const { siap } = useRuang();
  return (
    <>
      <PageHeader title="Data Storytelling" subtitle="Antrean pengajuan yang belum diputus dan apa yang bisa dilakukan" />
      <div className="space-y-4">
        <TemuanUtama />
        <p className="pt-4 text-sm font-semibold text-neutral-600">Rincian pendukung</p>
        <Lipat judul="Gambaran sistem">
          <AngkaUtama />
        </Lipat>
        {!siap ? (
          <Loading />
        ) : (
          <>
            <Lipat judul={`Linimasa satu kasus arsip ${RUANG_DEMO}`}>
              <SatuKasus />
            </Lipat>
            <Lipat judul={`Yang bisa dikerjakan pengelola ${RUANG_DEMO}`}>
              <Saran />
            </Lipat>
            <Lipat judul="Simulasi perubahan satu keputusan">
              <Peragaan />
            </Lipat>
          </>
        )}
      </div>
    </>
  );
}

export default function CeritaPage() {
  return (
    <RuangProvider id_ruang={RUANG_DEMO} awalan="bi_">
      <Cerita />
    </RuangProvider>
  );
}
