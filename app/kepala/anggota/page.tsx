"use client";

import { useEffect, useState } from "react";
import { LuCheck, LuEye, LuPlus, LuUserCheck, LuUserX, LuX } from "react-icons/lu";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DataTable, Td } from "@/components/DataTable";
import { Drawer } from "@/components/Drawer";
import { FormUndang } from "@/components/FormUndang";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { TombolResetSandi } from "@/components/TombolResetSandi";
import { Toggle } from "@/components/Toggle";
import { useAuth } from "@/controllers/AuthProvider";
import { pesanError } from "@/controllers/authController";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtWaktu, rapi } from "@/lib/format";
import { ubahPermintaan, watchAuditRuang, watchPermintaan } from "@/models/kontenModel";
import { slotById } from "@/models/slotAplikasi";
import type { Akses, Audit, Gabung, Permintaan, UserDoc } from "@/models/types";
import { AKSES_ANGGOTA, putuskanGabung, ubahUser, watchGabungMasuk, watchUsersRuang } from "@/models/userModel";

const KOLOM: (keyof Akses)[] = ["Silsilah", "Dokumen", "Aset", "Kenangan", "NilaiAset"];

export default function AnggotaAksesPage() {
  const { profile } = useAuth();
  const { id_ruang } = useRuang();
  const [users, setUsers] = useState<UserDoc[]>([]);
  const [minta, setMinta] = useState<Permintaan[]>([]);
  const [log, setLog] = useState<Audit[]>([]);
  const [gabung, setGabung] = useState<Gabung[]>([]);
  const [undang, setUndang] = useState(false);
  const [msg, setMsg] = useState("");
  const [keluarkan, setKeluarkan] = useState<UserDoc | null>(null);

  useEffect(() => {
    const s = [watchUsersRuang(id_ruang, setUsers), watchPermintaan(id_ruang, setMinta), watchAuditRuang(id_ruang, setLog)];
    return () => s.forEach((f) => f());
  }, [id_ruang]);
  useEffect(() => (profile ? watchGabungMasuk(profile.email, setGabung) : undefined), [profile]);

  async function putuskan(g: Gabung, setuju: boolean) {
    try {
      await putuskanGabung(profile!, g, setuju);
      setMsg(`${g.nama} ${setuju ? "bergabung ke ruang" : "ditolak"}.`);
    } catch (e) {
      setMsg(pesanError(e));
    }
  }

  async function ubah(u: UserDoc, data: Parameters<typeof ubahUser>[2], catat: string, pesan = "") {
    try {
      await ubahUser(profile!, u, data, catat);
      setMsg(pesan);
    } catch (e) {
      setMsg(pesanError(e));
    }
  }

  const masuk = minta.filter((m) => m.status === "Diproses").sort((a, b) => b.dikirim.localeCompare(a.dikirim));
  const akses = log.filter((l) => l.tipe === "akses").slice(0, 5);
  const urut = [...users].sort((a, b) => (a.role === b.role ? a.nama.localeCompare(b.nama) : a.role === "anggota" ? -1 : 1));

  return (
    <>
      <PageHeader title="Anggota & Akses" subtitle="Atur siapa di keluarga yang boleh melihat apa" />
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold sm:text-2xl">Anggota keluarga</h2>
        <Button onClick={() => setUndang(true)}>
          <LuPlus className="size-4" /> Undang anggota
        </Button>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_316px]">
        <div className="min-w-0 space-y-4">
          <DataTable head={["Anggota", "Silsilah", "Dokumen", "Aset", "Kenangan", "Nilai aset", ""]} minWidth={760}>
            {urut.map((u) => (
              <tr key={u.uid}>
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar nama={u.nama} />
                    <div>
                      <p className="font-semibold">{u.nama}</p>
                      <p className="text-xs text-neutral-600">{u.role === "kepala" ? "Kepala Keluarga" : u.keterangan || "Anggota"}</p>
                      {u.status === "Nonaktif" && <Badge tone="danger">Dikeluarkan</Badge>}
                    </div>
                  </div>
                </Td>
                {KOLOM.map((k) => (
                  <Td key={k}>
                    {u.role === "kepala" ? (
                      <Badge>Penuh</Badge>
                    ) : (
                      <Toggle
                        label={`${k} untuk ${u.nama}`}
                        checked={!!(u.akses ?? AKSES_ANGGOTA)[k]}
                        disabled={u.status === "Nonaktif"}
                        onChange={(v) => ubah(u, { akses: { ...(u.akses ?? AKSES_ANGGOTA), [k]: v } }, `Ubah akses ${k}`)}
                      />
                    )}
                  </Td>
                ))}
                <Td>
                  <div className="flex gap-2">
                    <TombolResetSandi email={u.email} nama={u.nama} onPesan={setMsg} />
                    {u.role === "anggota" && (
                      <button
                        title={u.status === "Nonaktif" ? "Aktifkan lagi" : "Keluarkan dari ruang"}
                        aria-label={`${u.status === "Nonaktif" ? "Aktifkan lagi" : "Keluarkan"} ${u.nama}`}
                        className="grid size-9 place-items-center rounded-xl border border-neutral-200 hover:bg-neutral-50"
                        onClick={() => (u.status === "Nonaktif" ? ubah(u, { status: "Aktif" }, "Mengaktifkan anggota", `${u.nama} aktif lagi.`) : setKeluarkan(u))}
                      >
                        {u.status === "Nonaktif" ? <LuUserCheck className="size-4" /> : <LuUserX className="size-4" />}
                      </button>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </DataTable>
          {msg && <p className="text-sm text-primary-700">{msg}</p>}
          <Notice>Anggota hanya melihat dokumen yang kamu bagikan di kategori yang diizinkan. Dokumen yang mereka buka atau unduh diberi watermark dan tercatat.</Notice>
        </div>
        <div className="space-y-6">
          {gabung.length > 0 && (
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Permintaan bergabung</h2>
                <Badge tone="pending">{gabung.length}</Badge>
              </div>
              <div className="space-y-3">
                {gabung.map((g) => (
                  <div key={g.uid} className="rounded-2xl bg-primary-50 p-4">
                    <div className="flex items-center gap-3">
                      <Avatar nama={g.nama} />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold">{g.nama}</p>
                        <p className="truncate text-xs text-neutral-600">{g.email}</p>
                        {g.keterangan && <p className="text-xs text-neutral-600">{g.keterangan}</p>}
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button variant="success" className="h-9 flex-1" onClick={() => putuskan(g, true)}>
                        <LuCheck className="size-4" /> Setujui
                      </Button>
                      <Button variant="ghost" className="h-9" onClick={() => putuskan(g, false)}>
                        <LuX className="size-4" /> Tolak
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Permintaan masuk</h2>
              {masuk.length > 0 && <Badge tone="pending">{masuk.length} baru</Badge>}
            </div>
            {!masuk.length && <p className="text-sm text-neutral-600">Belum ada permintaan.</p>}
            <div className="space-y-3">
              {masuk.map((m) => {
                const s = slotById(m.id_slot);
                return (
                  <div key={m.id} className="rounded-2xl bg-revision-bg p-4">
                    <div className="flex items-center gap-3">
                      <Avatar nama={m.nama} />
                      <div>
                        <p className="text-[13px] font-semibold">
                          {m.nama.split(" ")[0]} minta {s?.nama ?? m.id_slot}
                        </p>
                        <p className="text-xs text-neutral-600">
                          {m.bentuk}, sebelum {m.sebelum}. {m.keperluan}
                        </p>
                      </div>
                    </div>
                    {m.pesan && <p className="mt-3 text-xs text-neutral-600">&quot;{m.pesan}&quot;</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button className="h-9 flex-1" href={`/kepala/arsip/isi/${m.id_slot}`} onClick={() => !m.dilihat && ubahPermintaan(m.id, { dilihat: new Date().toISOString() })}>
                        <LuPlus className="size-4" /> Isi slot {m.id_slot}
                      </Button>
                      <Button variant="soft" className="h-9" onClick={() => ubahPermintaan(m.id, { status: "Selesai", selesai: new Date().toISOString(), dilihat: m.dilihat ?? new Date().toISOString() })}>
                        Selesai
                      </Button>
                      <Button variant="ghost" className="h-9" onClick={() => ubahPermintaan(m.id, { status: "Ditolak", dilihat: m.dilihat ?? new Date().toISOString() })}>
                        Tolak
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card>
            <h2 className="mb-4 text-lg font-semibold">Aktivitas akses terbaru</h2>
            {!akses.length && <p className="text-sm text-neutral-600">Belum ada aktivitas.</p>}
            <ul className="space-y-3">
              {akses.map((l) => (
                <li key={l.id} className="flex gap-3 text-sm">
                  <LuEye className="mt-0.5 size-4 text-neutral-400" />
                  <span>
                    {l.nama.split(" ")[0]} {l.aktivitas.toLowerCase()} {rapi(l.objek)}
                    <span className="block text-xs text-neutral-600">{fmtWaktu(l.waktu)} WIB</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <Drawer open={undang} onClose={() => setUndang(false)} title="Undang anggota" subtitle={`Masuk ke ruang ${id_ruang} sebagai Anggota`}>
        <FormUndang id_ruang={id_ruang} onDone={() => setUndang(false)} />
      </Drawer>
      <Drawer open={!!keluarkan} onClose={() => setKeluarkan(null)} title="Keluarkan anggota?" subtitle={keluarkan?.nama}>
        <p className="text-sm">{keluarkan?.nama} tidak bisa lagi membuka arsip keluarga. Akunnya tidak dihapus, jadi bisa kamu aktifkan lagi. Salinan yang sudah diunduh tetap ada di perangkatnya.</p>
        <div className="mt-4 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setKeluarkan(null)}>
            Batal
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              ubah(keluarkan!, { status: "Nonaktif" }, "Mengeluarkan anggota", `${keluarkan!.nama} dikeluarkan dari ruang.`);
              setKeluarkan(null);
            }}
          >
            <LuUserX className="size-4" /> Ya, keluarkan
          </Button>
        </div>
      </Drawer>
    </>
  );
}
