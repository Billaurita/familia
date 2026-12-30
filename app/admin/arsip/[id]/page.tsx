"use client";

import { useParams } from "next/navigation";
import { Badge, StatusBadge } from "@/components/Badge";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Card } from "@/components/Card";
import { DataTable, Td } from "@/components/DataTable";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { durasiVersi, RUANG_DEMO, statusVersi, teksElemen } from "@/controllers/arsipBI";
import { useRuang } from "@/controllers/RuangProvider";
import { useFilterBI } from "@/controllers/useFilterBI";
import { fmtAngka, fmtWaktu } from "@/lib/format";

export default function DetailArsipPage() {
  const { id } = useParams<{ id: string }>();
  const { qs, qsPenuh } = useFilterBI();
  const { data, siap } = useRuang();
  if (!siap) return <Loading />;

  const p = data.posisi.find((x) => x.arsip?.id_arsip === id);
  const daftar = `/admin/arsip${qsPenuh}`; // query string lengkap = daftar yang sama persis (kategori, status, banding, filter BI)
  const crumbs = [{ label: "Ringkasan Sistem", href: `/admin${qs}` }, { label: `Arsip ${RUANG_DEMO}`, href: daftar }, { label: id }];

  if (!p?.terkini)
    return (
      <>
        <PageHeader title={`Detail Arsip ${id}`} />
        <Breadcrumb back={daftar} items={crumbs} />
        <div className="mt-6">
          <Notice tone="warn">
            Arsip {id} tidak ditemukan di ruang {RUANG_DEMO}.
          </Notice>
        </div>
      </>
    );

  const t = p.terkini;
  const anomali = p.riwayat.filter((r) => durasiVersi(r).anomali).length;

  return (
    <>
      <PageHeader title={`Detail Arsip ${id}`} subtitle={`${p.slot.kategori} › ${p.slot.id_slot} ${p.slot.nama}, data simulasi ${RUANG_DEMO}`} />
      <Breadcrumb back={daftar} backLabel="Kembali ke daftar" items={crumbs} />
      <Card className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Posisi terkini</h2>
          <StatusBadge status={p.status} />
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Versi terkini", `v${t.v.versi_ke} (${t.v.id_versi})`],
            ["Terakhir diubah", `${fmtWaktu(t.v.waktu_ubah)} WIB`],
            ["Usia pembaruan", `${p.usia} hari`],
            ["Jumlah versi", String(p.riwayat.length)],
          ].map(([a, b]) => (
            <div key={a}>
              <dt className="text-neutral-600">{a}</dt>
              <dd className="font-semibold">{b}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <h2 className="mt-8 mb-4 text-xl font-semibold sm:text-2xl">Riwayat versi</h2>
      <DataTable head={["versi_ke", "Waktu ubah (WIB)", "jumlah_elemen", "Keputusan", "Waktu putus (WIB)", "Durasi", "Catatan proses"]} minWidth={900}>
        {p.riwayat.map((r) => {
          const du = durasiVersi(r);
          return (
            <tr key={r.v.id_versi}>
              <Td className="font-semibold">v{r.v.versi_ke}</Td>
              <Td>{fmtWaktu(r.v.waktu_ubah)}</Td>
              <Td className={r.v.jumlah_elemen == null ? "text-neutral-600 italic" : ""}>{teksElemen(r.v.jumlah_elemen)}</Td>
              <Td>
                <StatusBadge status={statusVersi(r)} />
              </Td>
              <Td>{r.cek ? fmtWaktu(r.cek.waktu_putus) : "-"}</Td>
              <Td>{du.anomali ? <Badge tone="danger">Anomali</Badge> : du.jam !== null ? `${fmtAngka(du.jam)} jam` : "-"}</Td>
              <Td>{r.cek?.catatan_proses ?? "-"}</Td>
            </tr>
          );
        })}
      </DataTable>
      <div className="mt-4 space-y-3">
        <Notice>
          Versi terbaru ada di atas. Versi tanpa keputusan berstatus Menunggu, dan jumlah_elemen yang kosong ditulis &quot;tidak tercatat&quot;.
        </Notice>
        {anomali > 0 && (
          <Notice tone="warn">
            {anomali} keputusan tercatat lebih awal dari pengajuannya, jadi durasinya tidak dihitung.
          </Notice>
        )}
      </div>
    </>
  );
}
