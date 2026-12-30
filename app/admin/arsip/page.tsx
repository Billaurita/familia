"use client";

import Link from "next/link";
import { LuChevronRight, LuClock, LuFilePlus, LuGitCompare, LuInbox, LuX } from "react-icons/lu";
import { StatusBadge } from "@/components/Badge";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/Button";
import { Card, CardHeader } from "@/components/Card";
import { Chip, ChipRow } from "@/components/Chip";
import { DataTable, Td } from "@/components/DataTable";
import { Loading } from "@/components/Loading";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { bacaBanding, bacaStatus, daftarArsip, RUANG_DEMO, STATUS_ARSIP, statusVersi } from "@/controllers/arsipBI";
import { queryFilter } from "@/controllers/filterBI";
import type { Posisi } from "@/controllers/ruangController";
import { useRuang } from "@/controllers/RuangProvider";
import { useFilterBI } from "@/controllers/useFilterBI";
import { fmtWaktu } from "@/lib/format";
import { KATEGORI } from "@/models/slots";

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
      <span className="w-32 shrink-0 text-xs font-semibold text-neutral-600">{label}</span>
      <ChipRow>{children}</ChipRow>
    </div>
  );
}

function Tindakan({ icon: Icon, judul, ket, items }: { icon: React.ComponentType<{ className?: string }>; judul: string; ket: string; items: { key: string; label: string; href?: string }[] }) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <Icon className="size-5 text-primary-500" />
        <h2 className="flex-1 font-semibold">{judul}</h2>
        <span className="text-2xl font-semibold">{items.length}</span>
      </div>
      <p className="mb-3 text-xs text-neutral-600">{ket}</p>
      <ul className="space-y-1.5 text-sm">
        {items.slice(0, 5).map((it) => (
          <li key={it.key}>
            {it.href ? (
              <Link href={it.href} className="text-primary-600 hover:underline">
                {it.label}
              </Link>
            ) : (
              it.label
            )}
          </li>
        ))}
        {items.length > 5 && <li className="text-xs text-neutral-600">+{items.length - 5} lainnya</li>}
        {!items.length && <li className="text-neutral-600">Tidak ada.</li>}
      </ul>
    </Card>
  );
}

function Banding({ ps, detail, tutup }: { ps: Posisi[]; detail: (id: string) => string; tutup: () => void }) {
  return (
    <Card>
      <CardHeader
        title={`Bandingkan ${ps.map((p) => p.arsip!.id_arsip).join(" vs ")}`}
        action={
          <Button variant="ghost" className="h-8 px-2" onClick={tutup}>
            <LuX className="size-4" /> Tutup
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        {ps.map((p) => (
          <div key={p.arsip!.id_arsip} className="rounded-2xl bg-neutral-50 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <Link href={detail(p.arsip!.id_arsip)} className="font-semibold text-primary-600 hover:underline">
                {p.arsip!.id_arsip}
              </Link>
              <StatusBadge status={p.status} />
            </div>
            <dl className="mb-3 grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-neutral-600">Slot</dt>
              <dd>
                {p.slot.id_slot} ({p.slot.kategori})
              </dd>
              <dt className="text-neutral-600">Versi terkini</dt>
              <dd>v{p.terkini!.v.versi_ke}</dd>
              <dt className="text-neutral-600">Terakhir diubah</dt>
              <dd>{fmtWaktu(p.terkini!.v.waktu_ubah)} WIB</dd>
              <dt className="text-neutral-600">Usia</dt>
              <dd>{p.usia} hari</dd>
            </dl>
            <ul className="space-y-2 text-sm">
              {p.riwayat.map((r) => (
                <li key={r.v.id_versi} className="rounded-xl bg-white p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      v{r.v.versi_ke}, {fmtWaktu(r.v.waktu_ubah)}
                    </span>
                    <StatusBadge status={statusVersi(r)} />
                  </div>
                  <p className="mt-1 text-xs text-neutral-600">
                    {r.cek ? `Diputus ${fmtWaktu(r.cek.waktu_putus)}. ` : ""}Catatan: {r.cek?.catatan_proses ?? "tidak ada"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function DaftarArsipPage() {
  const { f, qs, ubah, ubahParam, qsPenuh } = useFilterBI();
  const { data, siap } = useRuang();
  const sp = new URLSearchParams(qsPenuh);
  const status = bacaStatus(sp.get("status"));
  const banding = bacaBanding(sp.get("banding"));
  if (!siap) return <Loading />;

  const d = daftarArsip(data, f.kategori, status);
  // detail membawa seluruh query string supaya Kembali memulihkan daftar yang sama persis
  const detail = (id: string) => `/admin/arsip/${id}${qsPenuh}`;
  const pilihBanding = (id: string) => ubahParam("banding", (banding.includes(id) ? banding.filter((x) => x !== id) : [...banding, id]).join(",") || null);
  const psBanding = banding.map((id) => data.posisi.find((p) => p.arsip?.id_arsip === id)).filter((p): p is Posisi => !!p?.terkini);

  return (
    <>
      <PageHeader title={`Daftar Arsip ${RUANG_DEMO}`} subtitle="Posisi terkini dari dataset simulasi kuliah, hanya metadata" />
      <Breadcrumb
        back={`/admin${qs}`}
        backLabel="Kembali ke Ringkasan"
        items={[{ label: "Ringkasan Sistem", href: `/admin${qs}` }, { label: `Arsip ${RUANG_DEMO}`, href: f.kategori ? `/admin/arsip${queryFilter({ ...f, kategori: null })}` : undefined }, ...(f.kategori ? [{ label: f.kategori }] : [])]}
      />
      <div className="mt-6 space-y-6">
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Filter</h2>
          <Filter label="Kategori">
            <Chip active={!f.kategori} onClick={() => ubah({ kategori: null })}>
              Semua
            </Chip>
            {KATEGORI.map((k) => (
              <Chip key={k} active={f.kategori === k} onClick={() => ubah({ kategori: k })}>
                {k}
              </Chip>
            ))}
          </Filter>
          <Filter label="Status arsip">
            <Chip active={!status} onClick={() => ubahParam("status", null)}>
              Semua
            </Chip>
            {STATUS_ARSIP.map((s) => (
              <Chip key={s} active={status === s} onClick={() => ubahParam("status", s)}>
                {s}
              </Chip>
            ))}
          </Filter>
          {(f.tahun || f.kelompok) && (
            <p className="text-xs text-neutral-600">
              Daftar ini selalu menampilkan posisi terkini {RUANG_DEMO}, jadi filter periode dan kelompok ruang tidak berlaku. Filternya masih tersimpan saat kamu kembali ke Ringkasan.
            </p>
          )}
        </Card>

        <div id="tindakan" className="grid scroll-mt-24 gap-6 md:grid-cols-3">
          <Tindakan
            icon={LuFilePlus}
            judul="Minta arsip yang belum ada"
            ket="Slot yang belum punya arsip."
            items={d.kosong.map((p) => ({ key: p.slot.id_slot, label: `${p.slot.id_slot} ${p.slot.nama} (${p.slot.kategori})` }))}
          />
          <Tindakan
            icon={LuInbox}
            judul="Periksa pengajuan"
            ket="Versi yang belum diputus, mulai dari yang paling lama menunggu."
            items={d.antrean.map((a) => ({ key: a.v.id_versi, label: `${a.arsip.id_arsip} v${a.v.versi_ke} (${a.slot.id_slot})`, href: detail(a.arsip.id_arsip) }))}
          />
          <Tindakan
            icon={LuClock}
            judul="Tinjau arsip lama"
            ket="Arsip yang terakhir diubah lebih dari 90 hari lalu."
            items={d.tinjau.map((p) => ({ key: p.arsip!.id_arsip, label: `${p.arsip!.id_arsip} (${p.usia} hari)`, href: detail(p.arsip!.id_arsip) }))}
          />
        </div>

        {psBanding.length === 2 && <Banding ps={psBanding} detail={detail} tutup={() => ubahParam("banding", null)} />}

        <section>
          <h2 className="mb-3 text-xl font-semibold">Arsip ({d.arsip.length})</h2>
          <p className="mb-3 text-sm text-neutral-600">
            <LuGitCompare className="mr-1 inline size-4" />
            Centang dua arsip untuk membandingkan. {banding.length === 1 && `Terpilih ${banding[0]}, pilih satu lagi.`}
          </p>
          <DataTable head={["Banding", "id_arsip", "Slot", "Kategori", "Versi terkini", "Terakhir diubah", "Usia", "Status", ""]} minWidth={900}>
            {d.arsip.map((p) => {
              const id = p.arsip!.id_arsip;
              const on = banding.includes(id);
              return (
                <tr key={id}>
                  <Td>
                    <input type="checkbox" aria-label={`Bandingkan ${id}`} checked={on} disabled={!on && banding.length >= 2} onChange={() => pilihBanding(id)} className="size-4" />
                  </Td>
                  <Td className="font-semibold">{id}</Td>
                  <Td>
                    {p.slot.id_slot} {p.slot.nama}
                  </Td>
                  <Td>{p.slot.kategori}</Td>
                  <Td>v{p.terkini!.v.versi_ke}</Td>
                  <Td>{fmtWaktu(p.terkini!.v.waktu_ubah)}</Td>
                  <Td>{p.usia} hari</Td>
                  <Td>
                    <StatusBadge status={p.status} />
                  </Td>
                  <Td>
                    <Button variant="soft" className="h-9" href={detail(id)}>
                      Detail <LuChevronRight className="size-4" />
                    </Button>
                  </Td>
                </tr>
              );
            })}
            {!d.arsip.length && (
              <tr>
                <Td className="text-neutral-600">Tidak ada arsip yang cocok dengan filter.</Td>
              </tr>
            )}
          </DataTable>
        </section>

        <section id="antrean" className="scroll-mt-24">
          <h2 className="mb-3 text-xl font-semibold">Antrean pemeriksaan ({d.antrean.length} versi menunggu)</h2>
          <DataTable head={["id_arsip", "Versi", "Slot", "Diajukan (WIB)", "Menunggu", ""]} minWidth={720}>
            {d.antrean.map((a) => (
              <tr key={a.v.id_versi}>
                <Td className="font-semibold">{a.arsip.id_arsip}</Td>
                <Td>
                  v{a.v.versi_ke} ({a.v.id_versi})
                </Td>
                <Td>
                  {a.slot.id_slot} ({a.slot.kategori})
                </Td>
                <Td>{fmtWaktu(a.v.waktu_ubah)}</Td>
                <Td>{a.hari} hari</Td>
                <Td>
                  <Button variant="soft" className="h-9" href={detail(a.arsip.id_arsip)}>
                    Detail <LuChevronRight className="size-4" />
                  </Button>
                </Td>
              </tr>
            ))}
            {!d.antrean.length && (
              <tr>
                <Td className="text-neutral-600">Tidak ada versi yang menunggu.</Td>
              </tr>
            )}
          </DataTable>
        </section>

        <section id="kosong" className="scroll-mt-24">
          <h2 className="mb-3 text-xl font-semibold">Slot kosong ({d.kosong.length})</h2>
          <DataTable head={["Slot", "Nama slot", "Kategori", "Status"]} minWidth={520}>
            {d.kosong.map((p) => (
              <tr key={p.slot.id_slot}>
                <Td className="font-semibold">{p.slot.id_slot}</Td>
                <Td>{p.slot.nama}</Td>
                <Td>{p.slot.kategori}</Td>
                <Td>
                  <StatusBadge status="Kosong" />
                </Td>
              </tr>
            ))}
            {!d.kosong.length && (
              <tr>
                <Td className="text-neutral-600">Semua slot sudah punya arsip.</Td>
              </tr>
            )}
          </DataTable>
        </section>
        <Notice>{RUANG_DEMO} adalah ruang contoh di dataset simulasi dan tidak terhubung ke aplikasi keluarga. Ruang lain hanya muncul sebagai angka gabungan di Ringkasan Sistem.</Notice>
      </div>
    </>
  );
}
