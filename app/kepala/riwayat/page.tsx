"use client";

import { useEffect, useState } from "react";
import { LuChevronRight } from "react-icons/lu";
import { StatusBadge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DrillChart } from "@/components/Charts";
import { Chip, ChipRow } from "@/components/Chip";
import { DataTable, Td } from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { TombolBukaAsli } from "@/components/TombolBerkas";
import { fmtUkuran } from "@/controllers/berkasController";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtWaktu, rapi } from "@/lib/format";
import { watchBerkas } from "@/models/berkasModel";
import { MAKS_AUDIT, watchAuditRuang } from "@/models/kontenModel";
import { KATEGORI } from "@/models/slots";
import type { Audit, Berkas, Kategori } from "@/models/types";

export default function RiwayatPage() {
  const { data, pengajuan, id_ruang } = useRuang();
  const [berkas, setBerkas] = useState<Berkas[]>([]);
  const [log, setLog] = useState<Audit[]>([]);
  useEffect(() => {
    const s = [watchBerkas(id_ruang, setBerkas), watchAuditRuang(id_ruang, setLog)];
    return () => s.forEach((f) => f());
  }, [id_ruang]);
  const [kat, setKat] = useState<Kategori | null>(null);
  const rows = data.posisi.filter((p) => p.terkini && (!kat || p.slot.kategori === kat));
  const ids = new Set(rows.map((p) => p.arsip!.id_arsip));
  const versi = pengajuan.filter((v) => ids.has(v.id_arsip));
  const berkasTampil = berkas.filter((b) => ids.has(b.id_arsip)).sort((a, b) => b.waktu.localeCompare(a.waktu));
  const unduhan = log.filter((l) => l.aktivitas === "Mengunduh");

  return (
    <>
      <PageHeader title="Riwayat Arsip" subtitle="Kapan arsip diperbarui dan siapa yang mengunduhnya" />
      <ChipRow>
        <Chip active={!kat} onClick={() => setKat(null)}>
          Semua
        </Chip>
        {KATEGORI.map((k) => (
          <Chip key={k} active={kat === k} onClick={() => setKat(k)}>
            {k}
          </Chip>
        ))}
      </ChipRow>
      <div className="mt-6">
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Pembaruan arsip</h2>
          <DrillChart waktu={versi.map((v) => v.waktu_ubah)} />
        </Card>
      </div>
      <h2 className="mt-8 mb-4 text-xl font-semibold">Daftar arsip</h2>
      <DataTable head={["id_arsip", "Slot", "Kategori", "Terakhir diubah", "Status", ""]}>
        {rows.map((p) => (
          <tr key={p.arsip!.id_arsip}>
            <Td className="font-semibold">{p.arsip!.id_arsip}</Td>
            <Td>
              {p.slot.id_slot} {p.arsip!.judul || p.slot.nama}
            </Td>
            <Td>{p.slot.kategori}</Td>
            <Td>{fmtWaktu(p.terkini!.v.waktu_ubah)}</Td>
            <Td>
              <StatusBadge status={p.status} />
            </Td>
            <Td>
              <Button variant="soft" className="h-9" href={`/kepala/riwayat/${p.arsip!.id_arsip}`}>
                Riwayat <LuChevronRight className="size-4" />
              </Button>
            </Td>
          </tr>
        ))}
      </DataTable>
      <h2 className="mt-8 mb-4 text-xl font-semibold">Berkas yang kamu unggah ({berkasTampil.length})</h2>
      <DataTable head={["Nama berkas", "id_arsip", "Ukuran", "Diunggah (WIB)", ""]}>
        {berkasTampil.map((b) => (
          <tr key={b.id_berkas}>
            <Td className="font-semibold">{b.nama}</Td>
            <Td>{b.id_arsip}</Td>
            <Td>{fmtUkuran(b.ukuran)}</Td>
            <Td>{fmtWaktu(b.waktu)}</Td>
            <Td>
              <TombolBukaAsli id={b.id_berkas} id_ruang={id_ruang} />
            </Td>
          </tr>
        ))}
        {!berkasTampil.length && (
          <tr>
            <Td className="text-neutral-600">Belum ada berkas.</Td>
          </tr>
        )}
      </DataTable>
      <h2 className="mt-8 text-xl font-semibold">Riwayat unduhan</h2>
      <p className="mt-1 mb-4 text-xs text-neutral-600">Diambil dari {MAKS_AUDIT} aktivitas terakhir di ruang ini.</p>
      <DataTable head={["Waktu (WIB)", "Pengguna", "Berkas"]}>
        {unduhan.map((l) => (
          <tr key={l.id}>
            <Td>{fmtWaktu(l.waktu)}</Td>
            <Td className="font-semibold">{l.nama}</Td>
            <Td>{rapi(l.objek)}</Td>
          </tr>
        ))}
        {!unduhan.length && (
          <tr>
            <Td className="text-neutral-600">Belum ada unduhan.</Td>
          </tr>
        )}
      </DataTable>
    </>
  );
}
