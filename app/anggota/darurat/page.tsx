"use client";

import { useEffect, useState } from "react";
import { LuEye, LuPhone } from "react-icons/lu";
import { BadgePolis, KontakKlaim } from "@/components/Asuransi";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { TombolUnduh } from "@/components/TombolBerkas";
import { dokumenAnggota } from "@/controllers/anggotaController";
import { susunDarurat, type BarisDarurat } from "@/controllers/asuransiController";
import { useAuth } from "@/controllers/AuthProvider";
import { useRuang } from "@/controllers/RuangProvider";
import { watchAsuransiDibagikan } from "@/models/asuransiModel";
import type { Asuransi } from "@/models/types";
import { AKSES_ANGGOTA } from "@/models/userModel";

function Bagian({ judul, isi, contoh }: { judul: string; isi: BarisDarurat[]; contoh: string }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">{judul}</h2>
      {!isi.length && <Notice tone="warn">Kepala Keluarga belum mengunggah berkas untuk keadaan ini, atau belum membagikannya ke Anggota. Yang biasanya dibutuhkan: {contoh}.</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        {isi.map(({ dok: { p, versi }, asuransi: a }) => (
          <Card key={p.slot.id_slot} className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">{p.arsip!.judul || p.slot.nama}</h3>
                <p className="text-xs text-neutral-600">
                  {p.slot.nama}
                  {a && `, ${a.penyedia}${a.nomor_samar ? ` (${a.nomor_samar})` : ""}`}
                </p>
              </div>
              {a?.berakhir && <BadgePolis berakhir={a.berakhir} />}
            </div>
            {a && (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-primary-50 px-3 py-2 text-sm">
                <LuPhone className="mt-0.5 size-4 shrink-0 text-primary-600" />
                <span>
                  Kontak klaim: <KontakKlaim kontak={a.kontak} />
                </span>
              </p>
            )}
            <p className="mt-3 flex-1 text-xs text-neutral-600">Asli disimpan di: {p.arsip!.lokasi || "belum dicatat"}</p>
            <div className="mt-3 space-y-2">
              {versi.v.id_berkas ? <TombolUnduh id={versi.v.id_berkas} /> : <p className="text-xs text-neutral-600">Berkasnya belum diunggah, baru ada kontaknya.</p>}
              <Button variant="soft" className="w-full" href={`/anggota/dokumen/${p.arsip!.id_arsip}`}>
                <LuEye className="size-4" /> Lihat detail
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default function DaruratPage() {
  const { profile } = useAuth();
  const { data, siap, id_ruang } = useRuang();
  const akses = profile!.akses ?? AKSES_ANGGOTA;
  const [asuransi, setAsuransi] = useState<Asuransi[] | null>(null);
  useEffect(() => (akses.Dokumen ? watchAsuransiDibagikan(id_ruang, setAsuransi) : undefined), [id_ruang, akses.Dokumen]);

  if (!akses.Dokumen)
    return (
      <>
        <PageHeader title="Keperluan Darurat" />
        <Notice tone="warn">Kepala Keluarga belum memberi akses kategori Dokumen untukmu.</Notice>
      </>
    );
  if (!siap || !asuransi) return <Loading />;
  const d = susunDarurat(dokumenAnggota(data, akses).filter((x) => x.p.slot.kategori === "Dokumen"), asuransi);
  return (
    <>
      <PageHeader title="Keperluan Darurat" subtitle="Berkas dan kontak yang dibutuhkan saat keadaan mendesak" />
      <div className="space-y-8">
        <Bagian judul="Jika ada yang sakit" isi={d.sakit} contoh="kartu BPJS, polis asuransi kesehatan, dan kontak klaim" />
        <Bagian judul="Jika ada yang meninggal dunia" isi={d.meninggal} contoh="akta kematian atau surat waris, polis asuransi jiwa, dan kontak klaim" />
      </div>
    </>
  );
}
