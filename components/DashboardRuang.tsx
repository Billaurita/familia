"use client";

import Link from "next/link";
import { LuArrowRight, LuCheck, LuChevronRight, LuClock, LuFolderOpen, LuPlus, LuTriangleAlert, LuUsers } from "react-icons/lu";
import { dibagikan } from "@/controllers/anggotaController";
import type { DataRuang } from "@/controllers/ruangController";
import { fmtWaktu } from "@/lib/format";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card, CardHeader } from "./Card";
import { BarList, Donut } from "./Charts";
import { CategoryTile, KatIcon } from "./Kategori";
import { KpiCard } from "./KpiCard";
import { Mascot } from "./Mascot";

const more = (href: string, label: string) => (
  <Link href={href} className="flex items-center gap-1 text-[13px] font-semibold text-primary-600 hover:underline">
    {label} <LuChevronRight className="size-4" />
  </Link>
);

export function DashboardRuang({ data, nama }: { data: DataRuang; nama: string }) {
  const k = data.kpi;
  const tersimpan = data.posisi.filter((p) => p.terkini).sort((a, b) => b.terkini!.v.waktu_ubah.localeCompare(a.terkini!.v.waktu_ubah));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1fr_272px]">
        <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-primary-600 to-accent-sky p-6 text-white sm:p-7">
          <p className="text-[11px] tracking-wider opacity-90">RUANG KELUARGA</p>
          <h2 className="mt-2 text-2xl font-bold sm:text-[30px]">Halo, {nama}!</h2>
          <p className="mt-2 max-w-md text-sm opacity-95 sm:text-base">
            {k.terisi} arsip tersimpan dan {data.kosong.length} slot masih kosong.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="white" href={data.kosong[0] ? `/kepala/arsip/isi/${data.kosong[0].slot.id_slot}` : "/kepala/arsip"}>
              <LuPlus className="size-4" /> Isi slot kosong
            </Button>
            <Button variant="dark" href="/kepala/riwayat">
              Lihat riwayat <LuArrowRight className="size-4" />
            </Button>
          </div>
          <Mascot size={150} className="absolute right-6 bottom-0 hidden md:block" />
        </section>
        <Card>
          <h2 className="text-lg font-semibold">Kelengkapan arsip</h2>
          <div className="mt-4 flex items-center gap-5">
            <Donut value={k.persen} size={112} />
            <div>
              <p className="text-[28px] font-bold">
                {k.terisi} / {k.total}
              </p>
              <p className="text-xs text-neutral-600">slot terisi</p>
              <span className="mt-2 inline-block">
                <Badge>{k.kategoriLengkap} kategori lengkap</Badge>
              </span>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        <KpiCard icon={LuCheck} label="Tersimpan" value={k.terisi} note={`dari ${k.total} slot`} />
        <KpiCard icon={LuUsers} label="Dibagikan" value={tersimpan.filter((p) => dibagikan(p.terkini!.v)).length} note="arsip terlihat Anggota" />
        <KpiCard icon={LuFolderOpen} label="Slot kosong" value={data.kosong.length} note="belum ada dokumen" />
        <KpiCard icon={LuTriangleAlert} label="Perlu ditinjau" value={k.perluDitinjau} note={`lebih dari 90 hari, median ${k.medianUsia} hari`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_332px]">
        <Card className="@container">
          <CardHeader title="Kelengkapan per kategori" action={more("/kepala/arsip", "Buka Arsip & Slot")} />
          <div className="grid gap-2 @2xs:grid-cols-2 @sm:gap-3 @2xl:grid-cols-4 @2xl:gap-4">
            {data.perKategori.map((c) => (
              <CategoryTile
                key={c.kategori}
                kategori={c.kategori}
                href={`/kepala/arsip?kategori=${c.kategori}`}
                tag={c.kosong ? `${c.kosong} kosong` : "Lengkap"}
                note={`${c.terisi} / ${c.total} slot terisi`}
                progress={(100 * c.terisi) / c.total}
              />
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Baru disimpan" action={more("/kepala/riwayat", "Lihat semua")} />
          {tersimpan.length === 0 && <p className="text-sm text-neutral-600">Belum ada arsip. Mulai dari satu slot kosong.</p>}
          <ul className="space-y-4">
            {tersimpan.slice(0, 4).map((p) => (
              <li key={p.slot.id_slot} className="flex items-center gap-3">
                <KatIcon kategori={p.slot.kategori} size="size-8" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{p.arsip!.judul || p.slot.nama}</p>
                  <p className="truncate text-xs text-neutral-600">
                    {p.slot.id_slot}, {fmtWaktu(p.terkini!.v.waktu_ubah)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="Usia pembaruan" />
          <BarList
            items={[
              { label: "0-30 hari", value: data.usia["0-30 hari"], display: `${data.usia["0-30 hari"]} arsip`, color: "bg-accent-green" },
              { label: "31-90 hari", value: data.usia["31-90 hari"], display: `${data.usia["31-90 hari"]} arsip`, color: "bg-accent-yellow" },
              { label: "> 90 hari", value: data.usia["> 90 hari"], display: `${data.usia["> 90 hari"]} arsip`, color: "bg-accent-orange" },
            ]}
          />
        </Card>
        <Card>
          <CardHeader title="Slot belum terisi" />
          {data.kosong.length === 0 && <p className="text-sm text-neutral-600">Semua slot sudah terisi.</p>}
          <ul className="space-y-3">
            {data.kosong.map((p) => (
              <li key={p.slot.id_slot} className="flex items-center gap-3 rounded-2xl bg-neutral-50 p-3">
                <Badge tone="empty">{p.slot.id_slot}</Badge>
                <span className="flex-1 text-sm font-medium">{p.slot.nama}</span>
                <Button variant="soft" className="h-9" href={`/kepala/arsip/isi/${p.slot.id_slot}`}>
                  <LuPlus className="size-4" /> Isi
                </Button>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Arsip perlu ditinjau" />
          <p className="-mt-2 mb-3 text-xs text-neutral-600">Arsip lama yang sebaiknya diperbarui.</p>
          {data.tinjau.length === 0 && <p className="text-sm text-neutral-600">Tidak ada arsip berusia lebih dari 90 hari.</p>}
          <ul className="space-y-3">
            {data.tinjau.map((p) => (
              <li key={p.slot.id_slot}>
                <Link href={`/kepala/riwayat/${p.arsip!.id_arsip}`} className="flex items-center gap-3 rounded-2xl bg-revision-bg p-3 hover:brightness-98">
                  <LuClock className="size-5 text-revision" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">
                      {p.slot.id_slot} {p.arsip?.judul || p.slot.nama}
                    </span>
                    <span className="block text-xs text-neutral-600">Terakhir diubah {p.usia} hari lalu</span>
                  </span>
                  <LuChevronRight className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
