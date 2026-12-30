"use client";

import { useEffect, useState } from "react";
import { LuBuilding2, LuCalendar, LuHash, LuPhone, LuUser, LuWallet } from "react-icons/lu";
import { ambilNilai, ambilNomor, watchAsuransi } from "@/models/asuransiModel";
import { fmtRupiah, JENIS_ASURANSI, KEPERLUAN, statusPolis, tampilNilai, VISIBILITAS } from "@/controllers/asuransiController";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtTanggal } from "@/lib/format";
import { slotAsuransi } from "@/models/slotAplikasi";
import type { Akses, Asuransi, IsianAsuransi, JenisAsuransi, Keperluan, Visibilitas } from "@/models/types";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card, CardHeader } from "./Card";
import { Input, Label, Select } from "./Field";

const TONE = { "Segera berakhir": "pending", "Sudah berakhir": "danger", Berlaku: "approved" } as const;

export function BadgePolis({ berakhir }: { berakhir: string }) {
  const { label } = statusPolis(berakhir);
  return <Badge tone={TONE[label]}>{label}</Badge>;
}

/** Kontak klaim; bagian yang berupa nomor bisa ditekan untuk menelepon. */
export function KontakKlaim({ kontak }: { kontak: string }) {
  const nomor = kontak.match(/\+?\d[\d\s()-]{2,}\d/)?.[0];
  if (!nomor) return <>{kontak}</>;
  const [awal, akhir] = [kontak.slice(0, kontak.indexOf(nomor)), kontak.slice(kontak.indexOf(nomor) + nomor.length)];
  return (
    <>
      {awal}
      <a href={`tel:${nomor.replace(/[^\d+]/g, "")}`} className="text-primary-600 underline">
        {nomor}
      </a>
      {akhir}
    </>
  );
}

/** Isian tambahan formulir unggah untuk slot asuransi. */
export function FormAsuransi({ id_slot, value: a, onChange, disabled }: { id_slot: string; value: IsianAsuransi; onChange: (a: IsianAsuransi) => void; disabled?: boolean }) {
  const set = (x: Partial<IsianAsuransi>) => onChange({ ...a, ...x });
  const polis = id_slot !== "D08";
  return (
    <fieldset disabled={disabled} className="space-y-5 rounded-2xl border border-neutral-200 p-4">
      <legend className="px-2 text-sm font-semibold">Data asuransi</legend>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label="Jenis *" name="jenis" value={a.jenis} onChange={(e) => set({ jenis: e.target.value as JenisAsuransi })}>
          {JENIS_ASURANSI.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
        <Select label="Keperluan *" name="keperluan" value={a.keperluan} onChange={(e) => set({ keperluan: e.target.value as Keperluan })}>
          {KEPERLUAN.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
        <Input label="Nama penyedia *" name="penyedia" icon={LuBuilding2} required maxLength={100} value={a.penyedia} onChange={(e) => set({ penyedia: e.target.value })} placeholder="mis. BPJS, AXA" />
        <Input label={`Nomor polis${polis ? " *" : ""}`} name="nomor" icon={LuHash} required={polis} maxLength={60} autoComplete="off" value={a.nomor} onChange={(e) => set({ nomor: e.target.value })} />
        <Input label={`Tanggal mulai${polis ? " *" : ""}`} name="mulai" type="date" icon={LuCalendar} required={polis} value={a.mulai} onChange={(e) => set({ mulai: e.target.value })} />
        <Input label="Tanggal berakhir (kosong = seumur hidup)" name="berakhir" type="date" icon={LuCalendar} min={a.mulai || undefined} value={a.berakhir} onChange={(e) => set({ berakhir: e.target.value })} />
        <Input label="Penerima manfaat (peran saja)" name="penerima" icon={LuUser} maxLength={60} value={a.penerima} onChange={(e) => set({ penerima: e.target.value })} placeholder="mis. Istri" />
        <Input label="Kontak klaim *" name="kontak" icon={LuPhone} required maxLength={120} value={a.kontak} onChange={(e) => set({ kontak: e.target.value })} placeholder="mis. Call center 1500 123" />
        <div>
          <Input label="Nilai pertanggungan (Rp)" name="nilai" icon={LuWallet} inputMode="numeric" maxLength={15} value={a.nilai ?? ""} onChange={(e) => { const n = e.target.value.replace(/\D/g, ""); set({ nilai: n ? Number(n) : null }); }} />
          {a.nilai !== null && <p className="mt-1 text-xs text-neutral-600">{fmtRupiah(a.nilai)}</p>}
        </div>
      </div>
      <p className="text-xs text-neutral-600">Anggota hanya melihat 4 karakter terakhir nomor polis. Nilai pertanggungan hanya tampil bagi Anggota dengan akses Nilai aset.</p>
    </fieldset>
  );
}

export function PilihVisibilitas({ value, onChange }: { value: Visibilitas; onChange: (v: Visibilitas) => void }) {
  return (
    <div>
      <Label>Siapa yang bisa melihat *</Label>
      <div className="flex flex-wrap gap-2">
        {VISIBILITAS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={`h-10 rounded-full px-4 text-sm font-medium ${value === v ? "bg-primary-500 text-white" : "border border-neutral-200 bg-white text-neutral-600"}`}
          >
            {v === "Dibagikan" ? "Dibagikan ke Anggota" : v}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-neutral-600">{value === "Dibagikan" ? "Anggota dengan akses kategori ini langsung bisa melihat dan mengunduh salinannya." : "Anggota tidak bisa melihat atau mengunduh berkas ini."}</p>
    </div>
  );
}

/** akses null = Kepala (nomor lengkap). Anggota: nomor tersamar, nilai mengikuti akses NilaiAset. */
export function DetailAsuransi({ a, akses }: { a: Asuransi; akses: Akses | null }) {
  const [nilai, setNilai] = useState<number | null>();
  const [nomor, setNomor] = useState(a.nomor_samar);
  const bolehNilai = !akses || akses.NilaiAset;
  const kepala = !akses;
  useEffect(() => {
    const gagal = (e: Error) => console.error("asuransi:", e.message);
    if (bolehNilai) ambilNilai(a.id_versi).then(setNilai, gagal);
    if (kepala) ambilNomor(a.id_versi).then(setNomor, gagal);
  }, [a.id_versi, bolehNilai, kepala]);
  return (
    <Card>
      <CardHeader title="Data asuransi" action={a.jenis !== "Lainnya" || a.berakhir ? <BadgePolis berakhir={a.berakhir} /> : undefined} />
      <dl className="divide-y divide-neutral-200 text-sm">
        {(
          [
            ["Jenis", a.jenis],
            ["Penyedia", a.penyedia],
            ["Nomor polis", nomor || "-"],
            ["Masa berlaku", a.mulai ? `${fmtTanggal(a.mulai)} sampai ${a.berakhir ? fmtTanggal(a.berakhir) : "seumur hidup"}` : a.berakhir ? `sampai ${fmtTanggal(a.berakhir)}` : "-"],
            ["Penerima manfaat", a.penerima || "-"],
            ["Kontak klaim", <KontakKlaim key="k" kontak={a.kontak} />],
            ["Nilai pertanggungan", tampilNilai(akses, nilai)],
            ["Keperluan", a.keperluan],
          ] as [string, React.ReactNode][]
        ).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-3">
            <dt className="text-neutral-600">{k}</dt>
            <dd className="text-right font-semibold break-words">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function RingkasanAsuransi() {
  const { data, id_ruang } = useRuang();
  const [list, setList] = useState<Asuransi[]>([]);
  useEffect(() => watchAsuransi(id_ruang, setList), [id_ruang]);
  const baris = data.posisi.filter((p) => slotAsuransi(p.slot.id_slot)).map((p) => ({ p, a: list.find((x) => x.id_versi === p.terkini?.v.id_versi) }));
  const segera = baris.filter(({ a }) => a && statusPolis(a.berakhir).label === "Segera berakhir").length;
  return (
    <Card className="mt-6">
      <CardHeader
        title="Asuransi keluarga"
        action={
          <span className="flex flex-wrap justify-end gap-2">
            <Badge>
              {baris.filter(({ p }) => p.terkini).length} / {baris.length} terisi
            </Badge>
            {segera > 0 && <Badge tone="pending">{segera} segera berakhir</Badge>}
          </span>
        }
      />
      <ul className="space-y-3">
        {baris.map(({ p, a }) => {
          const s = a && statusPolis(a.berakhir);
          return (
            <li key={p.slot.id_slot} className="flex flex-wrap items-center gap-3 rounded-2xl bg-neutral-50 p-3">
              <Badge tone="empty">{p.slot.id_slot}</Badge>
              <span className="min-w-40 flex-1 text-sm">
                <span className="block font-medium">{p.slot.nama}</span>
                <span className="block text-xs text-neutral-600">
                  {a ? `${a.penyedia}, ${a.berakhir ? `berakhir ${fmtTanggal(a.berakhir)}${s!.sisa! >= 0 ? ` (${s!.sisa} hari lagi)` : ""}` : "tanpa tanggal berakhir"}` : p.terkini ? "Data asuransi tidak tercatat" : "Belum diisi"}
                </span>
              </span>
              {a?.berakhir && <BadgePolis berakhir={a.berakhir} />}
              <Button variant="soft" className="h-9" href={p.arsip && p.terkini ? `/kepala/riwayat/${p.arsip.id_arsip}` : `/kepala/arsip/isi/${p.slot.id_slot}`}>
                {p.terkini ? "Lihat" : "Isi"}
              </Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
