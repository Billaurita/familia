"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LuSend } from "react-icons/lu";
import { DetailAsuransi } from "@/components/Asuransi";
import { Badge } from "@/components/Badge";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorText } from "@/components/Field";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { TombolUnduh } from "@/components/TombolBerkas";
import { dokumenAnggota } from "@/controllers/anggotaController";
import { useAuth } from "@/controllers/AuthProvider";
import { pesanError } from "@/controllers/authController";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtWaktu } from "@/lib/format";
import { watchAsuransiDibagikan } from "@/models/asuransiModel";
import { ambilSalinan, catatBuka } from "@/models/berkasModel";
import { slotAsuransi } from "@/models/slotAplikasi";
import type { Asuransi } from "@/models/types";
import { AKSES_ANGGOTA } from "@/models/userModel";

/** Pratinjau = hasil route unduh yang sudah ber-watermark; server mencatatnya sebagai "Membuka". */
function Pratinjau({ id, judul }: { id: string; judul: string }) {
  const { user } = useAuth();
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const diminta = useRef(false); // sekali per tampilan: setiap permintaan tercatat dan dihitung batas laju
  useEffect(() => {
    if (diminta.current) return;
    diminta.current = true;
    ambilSalinan(user!, id, true).then(
      ({ blob }) => setUrl(URL.createObjectURL(blob)),
      (e) => setErr(pesanError(e)),
    );
  }, [user, id]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  if (err) return <ErrorText>{err}</ErrorText>;
  if (!url) return <Loading text="Menyiapkan salinan ber-watermark…" />;
  return <iframe src={url} title={`Pratinjau ${judul}`} className="h-[75vh] w-full rounded-2xl bg-white" />;
}

export default function DokumenPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const { data, siap, id_ruang } = useRuang();
  const logged = useRef(false);
  const akses = profile!.akses ?? AKSES_ANGGOTA;
  const d = dokumenAnggota(data, akses).find((x) => x.p.arsip?.id_arsip === id);
  const judul = d ? d.p.arsip!.judul || d.p.slot.nama : "";
  const idBerkas = d?.versi.v.id_berkas;
  const slotPolis = !!d && slotAsuransi(d.p.slot.id_slot);
  const [listAsuransi, setListAsuransi] = useState<Asuransi[]>([]);
  useEffect(() => (slotPolis ? watchAsuransiDibagikan(id_ruang, setListAsuransi) : undefined), [slotPolis, id_ruang]);
  const asuransi = listAsuransi.find((a) => a.id_versi === d?.versi.v.id_versi);

  // tanpa berkas tidak ada pratinjau yang tercatat, jadi server diminta mencatat pembukaan halaman
  useEffect(() => {
    if (!d || idBerkas || logged.current) return;
    logged.current = true;
    catatBuka(user!, id);
  }, [d, idBerkas, id, user]);

  if (!siap) return <Loading />;
  if (!d) return <p>Dokumen tidak tersedia atau kamu tidak punya akses.</p>;

  return (
    <>
      <PageHeader title={judul} subtitle={`${d.p.slot.kategori} › ${d.p.slot.id_slot}, diperbarui ${fmtWaktu(d.versi.v.waktu_ubah)}`} />
      <Breadcrumb back="/anggota/dokumen" items={[{ label: "Dokumen Keluarga", href: "/anggota/dokumen" }, { label: judul }]} />
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="rounded-[24px] bg-neutral-200/60 p-4">
          {idBerkas ? (
            <Pratinjau key={idBerkas} id={idBerkas} judul={judul} />
          ) : (
            <Notice tone="warn">Kepala Keluarga belum mengunggah berkas untuk arsip ini, baru ada keterangannya.</Notice>
          )}
        </div>
        <div className="space-y-4">
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Detail dokumen</h2>
              <Badge tone="approved">Dibagikan</Badge>
            </div>
            <dl className="divide-y divide-neutral-200 text-sm">
              {[
                ["Kategori dan slot", `${d.p.slot.kategori}, ${d.p.slot.id_slot}`],
                ["Diperbarui", `${fmtWaktu(d.versi.v.waktu_ubah)} WIB`],
                ["Diunggah oleh", d.versi.v.diajukan_oleh ?? "Kepala Keluarga"],
                ["Anggota terkait", d.p.arsip!.anggota_terkait || "-"],
                ["Pemegang", d.p.arsip!.pemegang || "-"],
                ["Tanggal dokumen", d.p.arsip!.tanggal_dokumen || "-"],
                ["Asli disimpan di", d.p.arsip!.lokasi || "-"],
                ["Bentuk", d.p.arsip!.bentuk?.join(" + ") || "-"],
              ].map(([a, b]) => (
                <div key={a} className="flex justify-between gap-4 py-3">
                  <dt className="text-neutral-600">{a}</dt>
                  <dd className="text-right font-semibold">{b}</dd>
                </div>
              ))}
            </dl>
          </Card>
          {asuransi && <DetailAsuransi a={asuransi} akses={akses} />}
          {idBerkas && <TombolUnduh id={idBerkas} />}
          <Button variant="soft" className="w-full" href={`/anggota/permintaan?slot=${d.p.slot.id_slot}`}>
            <LuSend className="size-4" /> Minta salinan fisik
          </Button>
          <div className="rounded-2xl bg-primary-50 p-4 text-xs text-primary-700">
            <p className="font-semibold">Akses tercatat</p>
            <p className="mt-1">Kepala Keluarga bisa melihat kapan dokumen ini kamu buka atau unduh. Nama dan emailmu tercetak di salinan PDF.</p>
          </div>
        </div>
      </div>
    </>
  );
}
