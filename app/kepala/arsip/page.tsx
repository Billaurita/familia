"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LuArrowLeft, LuChevronRight, LuDownload, LuPlus } from "react-icons/lu";
import { StatusBadge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Chip, ChipRow } from "@/components/Chip";
import { DataTable, Td } from "@/components/DataTable";
import { KatIcon } from "@/components/Kategori";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { useRuang } from "@/controllers/RuangProvider";
import { unduhCsv } from "@/lib/format";
import { KATEGORI } from "@/models/slots";
import type { Kategori, Status } from "@/models/types";

const STATUS: (Status | "Semua")[] = ["Semua", "Tersimpan", "Kosong"];

function ArsipSlot() {
  const sp = useSearchParams();
  const router = useRouter();
  const { data, id_ruang } = useRuang();
  const kategori = (KATEGORI as string[]).includes(sp.get("kategori") ?? "") ? (sp.get("kategori") as Kategori) : null;
  const status = (sp.get("status") ?? "Semua") as Status | "Semua";
  const q = (sp.get("q") ?? "").toLowerCase();

  const set = (k: string, v: string | null) => {
    const p = new URLSearchParams(sp);
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`/kepala/arsip?${p}`);
  };

  const rows = data.posisi.filter(
    (p) =>
      (!kategori || p.slot.kategori === kategori) &&
      (status === "Semua" || p.status === status) &&
      (!q || [p.slot.id_slot, p.slot.nama, p.arsip?.id_arsip, p.arsip?.judul].some((s) => s?.toLowerCase().includes(q))),
  );

  const ekspor = () =>
    unduhCsv(
      `metadata-${id_ruang}${kategori ? "-" + kategori : ""}.csv`,
      rows.map((p) => ({
        id_ruang,
        id_slot: p.slot.id_slot,
        kategori: p.slot.kategori,
        id_arsip: p.arsip?.id_arsip ?? "",
        id_versi: p.terkini?.v.id_versi ?? "",
        versi_ke: p.terkini?.v.versi_ke ?? "",
        waktu_ubah: p.terkini?.v.waktu_ubah ?? "",
        jumlah_elemen: p.terkini?.v.jumlah_elemen ?? "",
        status: p.status,
        usia_hari: p.usia ?? "",
      })),
    );

  return (
    <>
      <PageHeader title="Arsip & Slot" subtitle={`${data.kpi.total} slot dalam 4 kategori. Klik kategori untuk melihat slotnya`} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <ChipRow>
          <Chip active={!kategori} onClick={() => set("kategori", null)}>
            Semua
          </Chip>
          {KATEGORI.map((k) => (
            <Chip key={k} active={kategori === k} onClick={() => set("kategori", k)}>
              {k}
            </Chip>
          ))}
        </ChipRow>
        <div className="flex gap-3">
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => set("status", e.target.value === "Semua" ? null : e.target.value)}
            className="h-10 rounded-full border border-neutral-200 bg-white px-4 text-sm"
          >
            {STATUS.map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </select>
          <Button variant="soft" className="h-10" onClick={ekspor}>
            <LuDownload className="size-4" /> Ekspor metadata
          </Button>
        </div>
      </div>

      <nav className="mt-6 flex items-center gap-4 text-sm" aria-label="Drill">
        <button onClick={() => set("kategori", null)} disabled={!kategori} className="flex items-center gap-2 font-medium text-neutral-600 disabled:opacity-50">
          <LuArrowLeft className="size-4" /> Drill-up
        </button>
        <span className="text-neutral-600">Semua kategori</span>
        {kategori && (
          <>
            <LuChevronRight className="size-4 text-neutral-400" />
            <span className="font-semibold text-primary-600">{kategori}</span>
          </>
        )}
        {q && <span className="text-xs text-neutral-600">Pencarian: &quot;{q}&quot;</span>}
      </nav>

      <div className="mt-5 grid gap-6 lg:grid-cols-[232px_1fr]">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:content-start">
          {data.perKategori.map((c) => (
            <button
              key={c.kategori}
              onClick={() => set("kategori", c.kategori)}
              className={`flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card ${kategori === c.kategori ? "ring-2 ring-primary-200" : ""}`}
            >
              <KatIcon kategori={c.kategori} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold">{c.kategori}</span>
                <span className="block text-xs text-neutral-600">
                  {c.terisi}/{c.total} slot terisi
                </span>
              </span>
              <LuChevronRight className="hidden size-4 text-neutral-400 sm:block" />
            </button>
          ))}
        </div>
        <div className="space-y-4">
          <DataTable head={["Slot", "Nama slot", "id_arsip", "Status", "Usia", "Aksi"]}>
            {rows.map((p) => (
              <tr key={p.slot.id_slot}>
                <Td>{p.slot.id_slot}</Td>
                <Td className="font-medium">{p.arsip?.judul || p.slot.nama}</Td>
                <Td>{p.arsip?.id_arsip ?? "-"}</Td>
                <Td>
                  <StatusBadge status={p.status} />
                </Td>
                <Td>{p.usia !== undefined ? `${p.usia} hari` : "-"}</Td>
                <Td>
                  {p.arsip && p.terkini ? (
                    <Button variant="soft" className="h-9" href={`/kepala/riwayat/${p.arsip.id_arsip}${kategori ? `?kategori=${kategori}` : ""}`}>
                      Lihat detail <LuChevronRight className="size-4" />
                    </Button>
                  ) : (
                    <Button className="h-9" href={`/kepala/arsip/isi/${p.slot.id_slot}`}>
                      <LuPlus className="size-4" /> Isi arsip
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <Td className="text-neutral-600">Tidak ada slot yang cocok.</Td>
              </tr>
            )}
          </DataTable>
          <Notice>Slot yang masih kosong ikut dihitung di persen kelengkapan.</Notice>
          <p className="text-xs text-neutral-600">
            Mau melihat tren pembaruan? Buka{" "}
            <Link className="text-primary-600 underline" href="/kepala/riwayat">
              Riwayat Arsip
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ArsipSlot />
    </Suspense>
  );
}
