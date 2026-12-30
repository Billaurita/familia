"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LuChevronRight, LuFileText, LuSend } from "react-icons/lu";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card, CardHeader } from "@/components/Card";
import { CategoryTile, KatIcon } from "@/components/Kategori";
import { Loading } from "@/components/Loading";
import { Mascot } from "@/components/Mascot";
import { PageHeader } from "@/components/PageHeader";
import { dokumenAnggota } from "@/controllers/anggotaController";
import { useAuth } from "@/controllers/AuthProvider";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtTanggal } from "@/lib/format";
import { watchPermintaan, watchResep } from "@/models/kontenModel";
import { slotById } from "@/models/slotAplikasi";
import { KATEGORI } from "@/models/slots";
import type { Permintaan, Resep } from "@/models/types";
import { AKSES_ANGGOTA } from "@/models/userModel";

export default function BerandaAnggota() {
  const { profile } = useAuth();
  const { data, siap, id_ruang } = useRuang();
  const akses = profile!.akses ?? AKSES_ANGGOTA;
  const [resep, setResep] = useState<Resep[]>([]);
  const [minta, setMinta] = useState<Permintaan[]>([]);
  useEffect(() => (akses.Kenangan ? watchResep(id_ruang, setResep) : undefined), [id_ruang, akses.Kenangan]);
  useEffect(() => watchPermintaan(id_ruang, setMinta), [id_ruang]);
  if (!siap) return <Loading />;

  const dok = dokumenAnggota(data, akses);
  const baru = [...dok].sort((a, b) => b.versi.v.waktu_ubah.localeCompare(a.versi.v.waktu_ubah)).slice(0, 3);
  const mine = minta.filter((m) => m.uid === profile!.uid).sort((a, b) => b.dikirim.localeCompare(a.dikirim)).slice(0, 3);
  const n = (k: string) => dok.filter((d) => d.p.slot.kategori === k).length;

  return (
    <>
      <PageHeader title="Beranda" subtitle={`Arsip keluarga ruang ${id_ruang}`} />
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-accent-orange to-accent-yellow p-6 text-white sm:p-7">
          <p className="text-[11px] tracking-wider opacity-90">ANGGOTA KELUARGA</p>
          <h2 className="mt-2 text-2xl font-bold sm:text-[30px]">Halo, {profile!.nama.split(" ")[0]}!</h2>
          <p className="mt-2 max-w-md text-sm sm:text-base">KK, resep, dan catatan aset keluarga bisa kamu buka di sini kapan saja.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="white" href="/anggota/dokumen">
              <LuFileText className="size-4" /> Buka dokumen
            </Button>
            <Button className="bg-neutral-900 hover:bg-neutral-900/90" href="/anggota/permintaan">
              <LuSend className="size-4" /> Minta dokumen
            </Button>
          </div>
          <Mascot size={150} className="absolute right-4 bottom-0 hidden md:block" />
        </section>
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Akses kamu</h2>
          <ul className="space-y-3">
            {KATEGORI.map((k) => (
              <li key={k} className="flex items-center gap-3 text-sm">
                <KatIcon kategori={k} size="size-7" />
                <span className="flex-1 font-medium">{k}</span>
                <span className="text-xs text-neutral-600">{akses[k] ? "Lihat & unduh" : "Tidak diizinkan"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-neutral-600">Diatur oleh Kepala Keluarga.</p>
        </Card>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {akses.Dokumen && <CategoryTile kategori="Dokumen" href="/anggota/dokumen" tag="Dibagikan" note={`${n("Dokumen")} dokumen siap dibuka`} />}
        {akses.Kenangan && <CategoryTile kategori="Kenangan" title="Resep Keluarga" href="/anggota/resep" tag="Resep" note={`${resep.length} resep keluarga`} />}
        {akses.Aset && <CategoryTile kategori="Aset" href="/anggota/dokumen?kategori=Aset" tag="Dibagikan" note={`${n("Aset")} catatan aset`} />}
        {akses.Silsilah && <CategoryTile kategori="Silsilah" href="/anggota/dokumen?kategori=Silsilah" tag={n("Silsilah") === 4 ? "Lengkap" : "Sebagian"} note={`${n("Silsilah")} arsip silsilah`} />}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_350px]">
        <Card>
          <CardHeader
            title="Baru diperbarui"
            action={
              <Link href="/anggota/dokumen" className="flex items-center gap-1 text-[13px] font-semibold text-primary-600">
                Lihat semua <LuChevronRight className="size-4" />
              </Link>
            }
          />
          <ul className="space-y-2">
            {baru.map((d) => (
              <li key={d.p.slot.id_slot}>
                <Link href={`/anggota/dokumen/${d.p.arsip!.id_arsip}`} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-neutral-50">
                  <KatIcon kategori={d.p.slot.kategori} size="size-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">
                      {d.p.arsip!.judul || d.p.slot.nama}
                    </span>
                    <span className="block text-xs text-neutral-600">Diperbarui {fmtTanggal(d.versi.v.waktu_ubah)}</span>
                  </span>
                  <LuChevronRight className="size-4 text-neutral-400" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader
            title="Permintaan saya"
            action={
              <Link href="/anggota/permintaan" className="flex items-center gap-1 text-[13px] font-semibold text-primary-600">
                Semua <LuChevronRight className="size-4" />
              </Link>
            }
          />
          {!mine.length && <p className="text-sm text-neutral-600">Belum ada permintaan.</p>}
          <ul className="space-y-3">
            {mine.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-neutral-50 p-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{slotById(m.id_slot)?.nama}</span>
                  <span className="block text-xs text-neutral-600">Diminta {fmtTanggal(m.dikirim)}</span>
                </span>
                <Badge tone={m.status === "Selesai" ? "approved" : m.status === "Ditolak" ? "revision" : "pending"}>{m.status}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
