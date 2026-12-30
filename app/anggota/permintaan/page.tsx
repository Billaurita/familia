"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { LuCalendar, LuCircleCheck, LuPencil, LuSend } from "react-icons/lu";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorText, Input, Label, Select, TextArea } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/controllers/AuthProvider";
import { pesanError } from "@/controllers/authController";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtTanggal, fmtWaktu } from "@/lib/format";
import { kirimPermintaan, watchPermintaan } from "@/models/kontenModel";
import { SLOT_APLIKASI, slotById } from "@/models/slotAplikasi";
import type { Permintaan } from "@/models/types";

const BENTUK = ["Salinan digital", "Fotokopi dikirim", "Asli dipinjam"];

function Form() {
  const { profile } = useAuth();
  const { id_ruang } = useRuang();
  const sp = useSearchParams();
  const awal = { id_slot: sp.get("slot") ?? "D05", keperluan: "", sebelum: "", bentuk: BENTUK[0], pesan: "" };
  const [f, setF] = useState(awal);
  const [list, setList] = useState<Permintaan[]>([]);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => watchPermintaan(id_ruang, setList), [id_ruang]);
  const mine = list.filter((m) => m.uid === profile!.uid).sort((a, b) => b.dikirim.localeCompare(a.dikirim));

  return (
    <>
      <PageHeader title="Permintaan Saya" subtitle="Minta dokumen ke Kepala Keluarga dan pantau statusnya" />
      <div className="grid gap-6 xl:grid-cols-[1fr_332px]">
        <Card>
          <h2 className="mb-5 text-lg font-semibold">Minta dokumen baru</h2>
          <form
            className="space-y-5"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr("");
              try {
                await kirimPermintaan(profile!, f);
                setOk("Permintaan terkirim ke Kepala Keluarga.");
                setF(awal);
              } catch (e) {
                setErr(pesanError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Select label="Dokumen yang dibutuhkan" name="slot" value={f.id_slot} onChange={(e) => setF({ ...f, id_slot: e.target.value })}>
              {SLOT_APLIKASI.map((s) => (
                <option key={s.id_slot} value={s.id_slot}>
                  {s.nama} (slot {s.id_slot})
                </option>
              ))}
            </Select>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Keperluan" name="keperluan" icon={LuPencil} required maxLength={200} placeholder="mis. Urusan waris di notaris" value={f.keperluan} onChange={(e) => setF({ ...f, keperluan: e.target.value })} />
              <Input label="Dibutuhkan sebelum" name="sebelum" type="date" icon={LuCalendar} required value={f.sebelum} onChange={(e) => setF({ ...f, sebelum: e.target.value })} />
            </div>
            <div>
              <Label>Bentuk yang dibutuhkan</Label>
              <div className="flex flex-wrap gap-2">
                {BENTUK.map((b) => (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={f.bentuk === b}
                    onClick={() => setF({ ...f, bentuk: b })}
                    className={`h-10 rounded-full px-4 text-sm font-medium ${f.bentuk === b ? "bg-primary-500 text-white" : "border border-neutral-200 bg-white text-neutral-600"}`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <TextArea label="Pesan untuk Kepala Keluarga (opsional)" name="pesan" maxLength={1000} value={f.pesan} onChange={(e) => setF({ ...f, pesan: e.target.value })} />
            <ErrorText>{err}</ErrorText>
            {ok && <p className="text-sm text-approved">{ok}</p>}
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setF(awal)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Mengirim…" : "Kirim permintaan"} <LuSend className="size-4" />
              </Button>
            </div>
          </form>
        </Card>
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Riwayat permintaan</h2>
          {!mine.length && <p className="text-sm text-neutral-600">Belum ada permintaan.</p>}
          <ul className="space-y-3">
            {mine.map((m) => {
              const langkah: [string, string | undefined][] = [
                ["Dikirim", m.dikirim],
                ["Dilihat Kepala Keluarga", m.dilihat],
                [m.status === "Ditolak" ? "Ditolak" : "Diarsipkan & dibagikan", m.selesai ?? (m.status === "Ditolak" ? m.dilihat : undefined)],
              ];
              return (
                <li key={m.id} className="rounded-2xl bg-neutral-50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-semibold">{slotById(m.id_slot)?.nama}</p>
                    <Badge tone={m.status === "Selesai" ? "approved" : m.status === "Ditolak" ? "revision" : "pending"}>{m.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-neutral-600">sebelum {fmtTanggal(m.sebelum)}</p>
                  <ul className="mt-3 space-y-2 text-xs">
                    {langkah.map(([t, w]) => (
                      <li key={t} className={`flex items-center gap-2 ${w ? "" : "text-neutral-400"}`}>
                        <LuCircleCheck className={`size-4 ${w ? "text-approved" : ""}`} /> {t}
                        {w && ` ${fmtWaktu(w)}`}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
