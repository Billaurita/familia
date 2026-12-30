"use client";

import { useEffect, useState } from "react";
import { LuHeart, LuMessageCircle } from "react-icons/lu";
import { Mascot } from "@/components/Mascot";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { TombolUnduh } from "@/components/TombolBerkas";
import { useAuth } from "@/controllers/AuthProvider";
import { useRuang } from "@/controllers/RuangProvider";
import { watchResep } from "@/models/kontenModel";
import type { Resep } from "@/models/types";
import { AKSES_ANGGOTA } from "@/models/userModel";

export default function ResepPage() {
  const { profile } = useAuth();
  const { id_ruang } = useRuang();
  const [list, setList] = useState<Resep[]>([]);
  const [pilih, setPilih] = useState(0);
  const boleh = (profile!.akses ?? AKSES_ANGGOTA).Kenangan;
  useEffect(() => (boleh ? watchResep(id_ruang, setList) : undefined), [id_ruang, boleh]);
  const r = list[pilih] ?? list[0]; // daftar bisa memendek saat Kepala menghapus resep

  if (!boleh)
    return (
      <>
        <PageHeader title="Resep Keluarga" />
        <Notice tone="warn">Kepala Keluarga belum memberi akses kategori Kenangan untukmu.</Notice>
      </>
    );

  return (
    <>
      <PageHeader title="Resep Keluarga" subtitle={`${list.length} resep yang dicatat keluarga`} />
      <div className="grid gap-6 lg:grid-cols-[266px_1fr]">
        <ul className="flex gap-3 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {list.map((x, i) => (
            <li key={x.id} className="shrink-0">
              <button
                onClick={() => setPilih(i)}
                className={`flex w-60 items-center gap-3 rounded-2xl p-3 text-left shadow-card lg:w-full ${x === r ? "bg-revision-bg ring-1 ring-accent-orange" : "bg-white"}`}
              >
                <span className="grid size-8 place-items-center rounded-lg bg-kenangan text-white">
                  <LuHeart className="size-4" />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold">{x.nama}</span>
                  <span className="block text-xs text-neutral-600">
                    {[x.dari, x.durasi].filter(Boolean).join(", ")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!r && <Notice>Belum ada resep. Kepala Keluarga bisa menambahkannya di menu Resep Keluarga.</Notice>}
        {r && (
          <article className="overflow-hidden rounded-[24px] bg-white shadow-card">
            <header className="relative bg-gradient-to-r from-accent-orange to-accent-yellow p-6 text-white">
              <p className="text-[11px] tracking-wider opacity-90">RESEP KELUARGA</p>
              <h2 className="mt-1 text-2xl font-bold sm:text-[30px]">{r.nama}</h2>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {[`Dari: ${r.dari}`, r.asal && `Asal: ${r.asal}`, r.porsi, r.durasi, r.rasa].filter(Boolean).map((t) => (
                  <span key={t} className="rounded-full bg-white/25 px-3 py-1">
                    {t}
                  </span>
                ))}
              </div>
              <Mascot size={90} className="absolute right-6 bottom-2 hidden sm:block" />
            </header>
            <div className="grid gap-6 p-6 md:grid-cols-2">
              <section>
                <h3 className="mb-3 text-lg font-semibold">Bahan</h3>
                <ul className="space-y-2 text-sm">
                  {r.bahan.map((b, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent-orange" /> {b}
                    </li>
                  ))}
                </ul>
              </section>
              <section>
                <h3 className="mb-3 text-lg font-semibold">Langkah</h3>
                <ol className="space-y-3 text-sm">
                  {r.langkah.map((l, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-revision-bg text-xs text-revision">{i + 1}</span> {l}
                    </li>
                  ))}
                </ol>
              </section>
            </div>
            <div className="mx-6 mb-6 max-w-xs">
              <TombolUnduh key={r.id} id={r.id} jenis="resep" />
              {r.id_foto && <p className="mt-2 text-xs text-neutral-600">Foto resep ini ada di PDF-nya.</p>}
            </div>
            {r.pesan && (
              <p className="mx-6 mb-6 flex gap-2 rounded-2xl bg-pending-bg px-4 py-3 text-sm text-pending">
                <LuMessageCircle className="mt-0.5 size-4 shrink-0" /> Pesan {r.dari}: &quot;{r.pesan}&quot;
              </p>
            )}
          </article>
        )}
      </div>
    </>
  );
}
