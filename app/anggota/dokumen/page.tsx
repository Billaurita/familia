"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LuEye, LuFileText, LuHouse, LuSend } from "react-icons/lu";
import { Button } from "@/components/Button";
import { Chip, ChipRow } from "@/components/Chip";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { TombolUnduh } from "@/components/TombolBerkas";
import { dokumenAnggota, kategoriDiizinkan } from "@/controllers/anggotaController";
import { useAuth } from "@/controllers/AuthProvider";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtTanggal } from "@/lib/format";
import type { Kategori } from "@/models/types";
import { AKSES_ANGGOTA } from "@/models/userModel";

const GARIS: Record<Kategori, string> = { Silsilah: "bg-silsilah", Dokumen: "bg-dokumen", Aset: "bg-aset", Kenangan: "bg-kenangan" };

function DokumenList() {
  const { profile } = useAuth();
  const { data, siap } = useRuang();
  const sp = useSearchParams();
  const router = useRouter();
  const akses = profile!.akses ?? AKSES_ANGGOTA;
  const boleh = kategoriDiizinkan(akses);
  const kat = boleh.find((k) => k === sp.get("kategori")) ?? null;
  const q = (sp.get("q") ?? "").toLowerCase();
  if (!siap) return <Loading />;

  const dok = dokumenAnggota(data, akses).filter((d) => (!kat || d.p.slot.kategori === kat) && (!q || `${d.p.arsip!.judul} ${d.p.slot.nama}`.toLowerCase().includes(q)));
  const kosong = data.posisi.filter((p) => boleh.includes(p.slot.kategori) && (!kat || p.slot.kategori === kat) && !p.terkini);

  return (
    <>
      <PageHeader title="Dokumen Keluarga" subtitle="Dokumen yang dibagikan Kepala Keluarga" />
      <ChipRow>
        <Chip active={!kat} onClick={() => router.replace("/anggota/dokumen")}>
          Semua ({dokumenAnggota(data, akses).length})
        </Chip>
        {boleh.map((k) => (
          <Chip key={k} active={kat === k} onClick={() => router.replace(`/anggota/dokumen?kategori=${k}`)}>
            {k}
          </Chip>
        ))}
      </ChipRow>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {dok.map(({ p, versi }) => (
          <div key={p.slot.id_slot} className="flex flex-col rounded-[20px] bg-white p-3 shadow-card">
            <div className="grid h-28 place-items-center rounded-2xl bg-primary-50" aria-hidden>
              <div className="w-28 rounded-md bg-white p-2 shadow">
                <span className={`block h-1.5 w-12 rounded ${GARIS[p.slot.kategori]}`} />
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="mt-1.5 block h-1 rounded bg-neutral-200" />
                ))}
              </div>
            </div>
            <h2 className="mt-3 px-1 text-lg font-semibold">{p.arsip!.judul || p.slot.nama}</h2>
            <p className="mt-2 flex items-center gap-2 px-1 text-xs text-neutral-600">
              Diperbarui {fmtTanggal(versi.v.waktu_ubah)}
            </p>
            <p className="mt-2 flex flex-1 items-center gap-1.5 px-1 text-xs text-neutral-600">
              <LuHouse className="size-3.5" /> Asli: {p.arsip!.lokasi || "lokasi belum dicatat"}
            </p>
            <div className="mt-3 space-y-2">
              <Button className="w-full" href={`/anggota/dokumen/${p.arsip!.id_arsip}`}>
                <LuEye className="size-4" /> Lihat
              </Button>
              {versi.v.id_berkas ? <TombolUnduh id={versi.v.id_berkas} variant="soft" /> : <p className="grid h-11 place-items-center text-xs text-neutral-600">Berkas belum diunggah</p>}
            </div>
          </div>
        ))}
        {kosong.map((p) => (
          <div key={p.slot.id_slot} className="grid place-items-center rounded-[20px] border-2 border-dashed border-accent-orange bg-revision-bg p-6 text-center">
            <div>
              <span className="mx-auto grid size-10 place-items-center rounded-full bg-accent-orange text-white">
                <LuFileText className="size-5" />
              </span>
              <p className="mt-3 text-[13px] font-semibold">{p.slot.nama}</p>
              <p className="mt-1 text-xs text-neutral-600">Belum tersedia. Minta ke Kepala Keluarga.</p>
              <Button className="mt-3 h-9" href={`/anggota/permintaan?slot=${p.slot.id_slot}`}>
                <LuSend className="size-4" /> Minta dokumen
              </Button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6">
        <Notice>Setiap dokumen yang kamu buka atau unduh diberi watermark namamu dan tercatat di riwayat Kepala Keluarga.</Notice>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <DokumenList />
    </Suspense>
  );
}
