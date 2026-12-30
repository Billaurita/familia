"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { LuDownload, LuRefreshCw } from "react-icons/lu";
import { DetailAsuransi } from "@/components/Asuransi";
import { StatusBadge } from "@/components/Badge";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DrillChart } from "@/components/Charts";
import { DataTable, Td } from "@/components/DataTable";
import { ErrorText } from "@/components/Field";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { TombolBukaAsli } from "@/components/TombolBerkas";
import { Toggle } from "@/components/Toggle";
import { dibagikan } from "@/controllers/anggotaController";
import { useAuth } from "@/controllers/AuthProvider";
import { pesanError } from "@/controllers/authController";
import { kelompokUsia } from "@/controllers/ruangController";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtTanggal, fmtWaktu, unduhCsv } from "@/lib/format";
import { ubahVisibilitas } from "@/models/arsipModel";
import { watchAsuransi } from "@/models/asuransiModel";
import { slotAsuransi } from "@/models/slotAplikasi";
import type { Asuransi, MetadataArsip } from "@/models/types";

function Keterangan({ m }: { m?: MetadataArsip }) {
  if (!m) return "-";
  const rinci = [m.anggota_terkait, m.lokasi && `Asli di ${m.lokasi}`, m.pemegang && `Dipegang ${m.pemegang}`, m.tanggal_dokumen && `Tanggal dokumen ${fmtTanggal(m.tanggal_dokumen)}`, m.bentuk?.join(" + "), m.catatan];
  return (
    <>
      <p className="font-semibold">{m.judul || "Tanpa judul"}</p>
      <p className="mt-1 max-w-md text-xs break-words text-neutral-600">{rinci.filter(Boolean).join(". ")}</p>
    </>
  );
}

/** Drill-through dari daftar arsip memakai id_arsip (P07). Filter kategori asal dipertahankan saat kembali. */
function Detail() {
  const { id } = useParams<{ id: string }>();
  const kategori = useSearchParams().get("kategori");
  const { data, siap, id_ruang } = useRuang();
  const { profile } = useAuth();
  const [asuransi, setAsuransi] = useState<Asuransi[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const [err, setErr] = useState("");
  const p = data.posisi.find((x) => x.arsip?.id_arsip === id);
  const slotPolis = !!p && slotAsuransi(p.slot.id_slot);
  useEffect(() => (slotPolis ? watchAsuransi(id_ruang, setAsuransi) : undefined), [slotPolis, id_ruang]);
  if (!siap) return <Loading />;
  if (!p?.terkini) return <p>Arsip {id} tidak ditemukan di ruang {id_ruang}.</p>;
  const t = p.terkini;
  const polis = asuransi.find((a) => a.id_versi === t.v.id_versi);
  const ubah = async (bagi: boolean) => {
    setSibuk(true);
    setErr("");
    try {
      await ubahVisibilitas(profile!, p.arsip!, t.v, bagi ? "Dibagikan" : "Hanya Kepala");
    } catch (e) {
      setErr(pesanError(e));
    } finally {
      setSibuk(false);
    }
  };
  const back = kategori ? `/kepala/arsip?kategori=${kategori}` : "/kepala/riwayat";

  return (
    <>
      <PageHeader title={`Detail Arsip ${id}`} subtitle={`${p.slot.kategori} › ${p.slot.id_slot} ${p.arsip?.judul || p.slot.nama}`} />
      <Breadcrumb
        back={back}
        backLabel={kategori ? `Kembali (filter ${kategori} tetap)` : "Kembali"}
        items={[{ label: "Arsip & Slot", href: "/kepala/arsip" }, { label: p.slot.kategori, href: `/kepala/arsip?kategori=${p.slot.kategori}` }, { label: id }]}
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Posisi terkini</h2>
            <StatusBadge status={p.status} />
          </div>
          <dl className="divide-y divide-neutral-200 text-sm">
            {[
              ["Terakhir diubah", `${fmtWaktu(t.v.waktu_ubah)} WIB`],
              ["Usia pembaruan", `${p.usia} hari (${kelompokUsia(p.usia!)})`],
              ["Disimpan oleh", t.v.diajukan_oleh ?? "Kepala Keluarga"],
            ].map(([a, b]) => (
              <div key={a} className="flex justify-between gap-4 py-3.5">
                <dt className="text-neutral-600">{a}</dt>
                <dd className="text-right font-semibold">{b}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button href={`/kepala/arsip/isi/${p.slot.id_slot}`}>
              <LuRefreshCw className="size-4" /> Perbarui arsip
            </Button>
            <Button
              variant="soft"
              onClick={() =>
                unduhCsv(
                  `riwayat-${id}.csv`,
                  p.riwayat.map((r) => ({
                    id_arsip: id,
                    id_versi: r.v.id_versi,
                    versi_ke: r.v.versi_ke,
                    waktu_ubah: r.v.waktu_ubah,
                    jumlah_elemen: r.v.jumlah_elemen ?? "",
                  })),
                )
              }
            >
              <LuDownload className="size-4" /> Ekspor metadata
            </Button>
          </div>
        </Card>
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Pembaruan</h2>
          <DrillChart waktu={p.riwayat.map((r) => r.v.waktu_ubah)} />
        </Card>
      </div>
      <h2 className="mt-8 mb-4 text-xl font-semibold sm:text-2xl">Riwayat pembaruan</h2>
      <DataTable head={["Disimpan (WIB)", "Keterangan", "Berkas", "Dibagikan ke Anggota"]} minWidth={760}>
        {p.riwayat.map((r) => (
          <tr key={r.v.id_versi}>
            <Td>{fmtWaktu(r.v.waktu_ubah)}</Td>
            <Td>
              <Keterangan m={r.v.metadata ?? (r === t ? p.arsip : undefined)} />
            </Td>
            <Td>{r.v.id_berkas ? <TombolBukaAsli id={r.v.id_berkas} id_ruang={id_ruang} /> : "-"}</Td>
            <Td>
              {r === t ? <Toggle label="Bagikan simpanan terbaru ke Anggota" checked={dibagikan(r.v)} disabled={sibuk} onChange={ubah} /> : <span className="text-xs text-neutral-600">Hanya kamu</span>}
            </Td>
          </tr>
        ))}
      </DataTable>
      {err && (
        <div className="mt-4">
          <ErrorText>{err}</ErrorText>
        </div>
      )}
      {polis && (
        <div className="mt-6 max-w-xl">
          <DetailAsuransi key={polis.id_versi} a={polis} akses={null} />
        </div>
      )}
      <div className="mt-4">
        <Notice>Simpanan terbaru ada di baris paling atas. Yang lama tidak dihapus, jadi masih bisa dibuka kalau kamu salah unggah. Anggota hanya melihat yang terbaru, kalau dibagikan.</Notice>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Detail />
    </Suspense>
  );
}
