"use client";

import { useEffect, useState } from "react";
import { LuHistory, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DataTable, Td } from "@/components/DataTable";
import { Drawer } from "@/components/Drawer";
import { ErrorText, Input, Label, TextArea } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { PageHeader } from "@/components/PageHeader";
import { ProgressBar } from "@/components/ProgressBar";
import { TombolBukaAsli } from "@/components/TombolBerkas";
import { useAuth } from "@/controllers/AuthProvider";
import { pesanError } from "@/controllers/authController";
import { fmtUkuran, galatUkuran, MAKS_FOTO, periksaFoto } from "@/controllers/berkasController";
import { useRuang } from "@/controllers/RuangProvider";
import { fmtWaktu, rapi } from "@/lib/format";
import type { BerkasBaru } from "@/models/berkasModel";
import { watchAuditRuang, watchResep } from "@/models/kontenModel";
import { hapusResep, simpanResep } from "@/models/resepModel";
import type { Audit, Resep } from "@/models/types";

const KOLOM = [
  ["nama", "Nama resep *", "mis. Rendang Mama"],
  ["dari", "Dari siapa *", "mis. Ibu"],
  ["asal", "Asal", "mis. Minang"],
  ["durasi", "Durasi", "mis. 2 jam"],
  ["porsi", "Porsi", "mis. 4 porsi"],
  ["rasa", "Rasa", "mis. Pedas sedang"],
] as const;
const MAKS_BARIS = 60;
const baris = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function FormResep({ lama, onSelesai }: { lama?: Resep; onSelesai: () => void }) {
  const { profile } = useAuth();
  const [f, setF] = useState({
    nama: lama?.nama ?? "",
    dari: lama?.dari ?? "",
    asal: lama?.asal ?? "",
    durasi: lama?.durasi ?? "",
    porsi: lama?.porsi ?? "",
    rasa: lama?.rasa ?? "",
    pesan: lama?.pesan ?? "",
    bahan: lama?.bahan.join("\n") ?? "",
    langkah: lama?.langkah.join("\n") ?? "",
  });
  const [foto, setFoto] = useState<BerkasBaru | null | undefined>(undefined); // undefined = tidak diubah, null = dihapus
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [kemajuan, setKemajuan] = useState<number | null>(null);

  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const el = e.target;
    const x = el.files?.[0];
    setFoto(undefined);
    setErr("");
    if (!x) return;
    try {
      const g = galatUkuran(x.size, MAKS_FOTO); // sebelum dibaca ke memori
      if (g) throw new Error(g);
      const bytes = new Uint8Array(await x.arrayBuffer());
      const mime = periksaFoto(x.name, bytes);
      await (await import("@/controllers/watermark")).kePdf(bytes, mime); // tolak foto yang nanti tidak bisa masuk PDF
      setFoto({ nama: x.name, mime, bytes });
    } catch (e) {
      el.value = "";
      setErr(pesanError(e));
    }
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    const [bahan, langkah] = [baris(f.bahan), baris(f.langkah)];
    if (!f.nama.trim() || !f.dari.trim() || !bahan.length || !langkah.length) return setErr("Isi nama, dari siapa, minimal satu bahan, dan minimal satu langkah.");
    if (bahan.length > MAKS_BARIS || langkah.length > MAKS_BARIS) return setErr(`Bahan dan langkah masing-masing maksimal ${MAKS_BARIS} baris.`);
    setBusy(true);
    setErr("");
    try {
      const teks = Object.fromEntries([...KOLOM.map(([k]) => k), "pesan" as const].map((k) => [k, f[k].trim()])) as Record<(typeof KOLOM)[number][0] | "pesan", string>;
      await simpanResep({ user: profile!, lama, isi: { ...teks, bahan, langkah }, foto, kemajuan: setKemajuan });
      onSelesai();
    } catch (e) {
      setErr(pesanError(e));
      setBusy(false);
      setKemajuan(null);
    }
  }

  return (
    <form onSubmit={simpan} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {KOLOM.map(([k, label, contoh]) => (
          <Input key={k} label={label} name={k} required={label.endsWith("*")} maxLength={100} placeholder={contoh} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        ))}
      </div>
      <TextArea label="Bahan * (satu per baris)" name="bahan" required rows={6} maxLength={6000} value={f.bahan} onChange={(e) => setF({ ...f, bahan: e.target.value })} />
      <TextArea label="Langkah * (satu per baris)" name="langkah" required rows={6} maxLength={12000} value={f.langkah} onChange={(e) => setF({ ...f, langkah: e.target.value })} />
      <TextArea label="Pesan keluarga (opsional)" name="pesan" maxLength={1000} value={f.pesan} onChange={(e) => setF({ ...f, pesan: e.target.value })} />
      <div>
        <Label htmlFor="foto">Foto (opsional)</Label>
        <input
          id="foto"
          type="file"
          accept=".jpg,.jpeg,.png"
          disabled={busy}
          onChange={pilihFoto}
          aria-describedby="ket-foto"
          className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-2 text-sm file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-primary-50 file:px-4 file:font-semibold file:text-primary-600"
        />
        <p id="ket-foto" className="mt-2 text-xs text-neutral-600">
          JPG atau PNG, maksimal 2 MB. Anggota melihatnya di PDF ber-watermark.
        </p>
        {foto && (
          <p className="mt-2 text-sm font-medium break-all">
            {foto.nama} ({fmtUkuran(foto.bytes.length)})
          </p>
        )}
        {lama?.id_foto && !foto && (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" checked={foto === null} onChange={(e) => setFoto(e.target.checked ? null : undefined)} /> Hapus foto yang sekarang
          </label>
        )}
        {kemajuan !== null && (
          <div className="mt-2">
            <ProgressBar value={kemajuan} />
          </div>
        )}
      </div>
      <ErrorText>{err}</ErrorText>
      <div className="flex justify-end gap-3">
        <Button variant="ghost" disabled={busy} onClick={onSelesai}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan…" : "Simpan resep"}
        </Button>
      </div>
    </form>
  );
}

export default function KelolaResepPage() {
  const { profile } = useAuth();
  const { id_ruang } = useRuang();
  const [list, setList] = useState<Resep[]>([]);
  const [log, setLog] = useState<Audit[]>([]);
  const [buka, setBuka] = useState<{ lama?: Resep } | null>(null);
  const [hapus, setHapus] = useState<Resep | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    const s = [watchResep(id_ruang, setList), watchAuditRuang(id_ruang, setLog)];
    return () => s.forEach((f) => f());
  }, [id_ruang]);
  const riwayat = log.filter((l) => l.tipe === "resep").slice(0, 10);

  return (
    <>
      <PageHeader title="Resep Keluarga" subtitle={`${list.length} resep tersimpan`} />
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setBuka({})}>
          <LuPlus className="size-4" /> Tambah resep
        </Button>
      </div>
      <DataTable head={["Resep", "Dari", "Durasi", "Bahan", "Langkah", "Foto", "Aksi"]} minWidth={720}>
        {[...list].sort((a, b) => a.nama.localeCompare(b.nama)).map((r) => (
          <tr key={r.id}>
            <Td className="font-semibold">{r.nama}</Td>
            <Td>{r.dari}</Td>
            <Td>{r.durasi || "-"}</Td>
            <Td>{r.bahan.length}</Td>
            <Td>{r.langkah.length}</Td>
            <Td>{r.id_foto ? <TombolBukaAsli id={r.id_foto} id_ruang={id_ruang} /> : "-"}</Td>
            <Td>
              <div className="flex flex-wrap gap-2">
                <Button variant="soft" className="h-9" onClick={() => setBuka({ lama: r })}>
                  <LuPencil className="size-4" /> Ubah
                </Button>
                <Button variant="danger" className="h-9" onClick={() => { setErr(""); setHapus(r); }}>
                  <LuTrash2 className="size-4" /> Hapus
                </Button>
              </div>
            </Td>
          </tr>
        ))}
        {!list.length && (
          <tr>
            <Td className="text-neutral-600">Belum ada resep. Tambahkan resep pertama keluargamu.</Td>
          </tr>
        )}
      </DataTable>
      <div className="mt-4">
        <Notice>Anggota dengan akses Kenangan bisa membaca resep dan mengunduh PDF-nya yang diberi watermark. Hanya kamu yang bisa mengubahnya.</Notice>
      </div>
      <Card className="mt-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <LuHistory className="size-5 text-primary-500" /> Riwayat perubahan resep
        </h2>
        {!riwayat.length && <p className="text-sm text-neutral-600">Belum ada perubahan.</p>}
        <ul className="space-y-2 text-sm">
          {riwayat.map((l) => (
            <li key={l.id}>
              {l.aktivitas}: <span className="font-semibold">{rapi(l.objek)}</span> <span className="text-xs text-neutral-600">oleh {l.nama}, {fmtWaktu(l.waktu)} WIB</span>
            </li>
          ))}
        </ul>
      </Card>
      <Drawer open={!!buka} onClose={() => setBuka(null)} title={buka?.lama ? "Ubah resep" : "Tambah resep"}>
        {buka && <FormResep lama={buka.lama} onSelesai={() => setBuka(null)} />}
      </Drawer>
      <Drawer open={!!hapus} onClose={() => setHapus(null)} title="Hapus resep?" subtitle={hapus?.nama}>
        <p className="text-sm">Resep{hapus?.id_foto ? " dan fotonya" : ""} dihapus permanen dan tidak bisa dikembalikan.</p>
        <div className="mt-4">
          <ErrorText>{err}</ErrorText>
        </div>
        <div className="mt-4 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setHapus(null)}>
            Batal
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await hapusResep(profile!, hapus!);
                setHapus(null);
              } catch (e) {
                setErr(pesanError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <LuTrash2 className="size-4" /> {busy ? "Menghapus…" : "Ya, hapus"}
          </Button>
        </div>
      </Drawer>
    </>
  );
}
