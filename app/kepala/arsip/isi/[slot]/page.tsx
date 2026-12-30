"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LuCalendar, LuCircleCheck, LuCircleX, LuClock, LuFileText, LuHouse, LuLock, LuSave, LuTriangleAlert, LuUser } from "react-icons/lu";
import { FormAsuransi, PilihVisibilitas } from "@/components/Asuransi";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorText, Input, Label, TextArea } from "@/components/Field";
import { Loading } from "@/components/Loading";
import { Mascot } from "@/components/Mascot";
import { PageHeader } from "@/components/PageHeader";
import { ProgressBar } from "@/components/ProgressBar";
import { galatAsuransi, isianAwal, visibilitasAwal } from "@/controllers/asuransiController";
import { useAuth } from "@/controllers/AuthProvider";
import { useRuang } from "@/controllers/RuangProvider";
import { pesanError } from "@/controllers/authController";
import { fmtUkuran, galatUkuran, periksaBerkas } from "@/controllers/berkasController";
import { fmtWaktu, hariIniWIB } from "@/lib/format";
import { simpanArsip } from "@/models/arsipModel";
import type { BerkasBaru } from "@/models/berkasModel";
import { ambilNilai, ambilNomor, ambilAsuransi } from "@/models/asuransiModel";
import { slotAsuransi, slotById } from "@/models/slotAplikasi";
import type { IsianAsuransi, MetadataArsip, Visibilitas } from "@/models/types";

const BENTUK = ["Asli", "Fotokopi", "Salinan digital"];
const KOSONG: MetadataArsip = { judul: "", anggota_terkait: "", lokasi: "", pemegang: "", tanggal_dokumen: "", bentuk: [], catatan: "" };
// Metadata tidak boleh memuat isi dokumen: tolak deret angka panjang (NIK/KK) dan nominal uang.
const ISI_TERLARANG = /\d{8,}|rp\.?\s?\d|\d{1,3}(\.\d{3}){2,}/i;

export default function IsiArsipPage() {
  const { slot: slotId } = useParams<{ slot: string }>();
  const slot = slotById(slotId);
  const router = useRouter();
  const { profile } = useAuth();
  const { data, siap, id_ruang } = useRuang();
  const pos = data.posisi.find((p) => p.slot.id_slot === slotId);
  const perbarui = !!pos?.arsip;
  const draftKey = `draft-${id_ruang}-${slotId}`;

  const [m, setM] = useState<MetadataArsip>(KOSONG);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [berkas, setBerkas] = useState<BerkasBaru | null>(null);
  const [errBerkas, setErrBerkas] = useState("");
  const [kemajuan, setKemajuan] = useState<number | null>(null);
  const lama = pos?.riwayat[0]?.v;
  const asuransi = slotAsuransi(slotId);
  const [a, setA] = useState<IsianAsuransi>(() => isianAwal(slotId));
  const [pilihan, setPilihan] = useState<Visibilitas | null>(null);
  const visibilitas = pilihan ?? (lama ? (lama.visibilitas ?? "Dibagikan") : visibilitasAwal(slotId, asuransi ? a.jenis : undefined));

  // Isi data asuransi versi terakhir (nomor dan nilai ada di dokumen terpisah), lalu timpa dengan draft bila ada.
  const idLama = lama?.id_versi;
  const [asuransiSiap, setAsuransiSiap] = useState(false);
  useEffect(() => {
    if (!asuransi || !siap || asuransiSiap) return;
    let batal = false;
    (async () => {
      const x = idLama ? await ambilAsuransi(idLama) : undefined;
      const [nomor, nilai] = x ? await Promise.all([ambilNomor(x.id_versi), ambilNilai(x.id_versi)]) : ["", null];
      const d = JSON.parse(localStorage.getItem(`${draftKey}-asuransi`) ?? "null") as Partial<IsianAsuransi> | null;
      if (batal) return;
      const { jenis, keperluan, penyedia, mulai, berakhir, penerima, kontak } = x ?? isianAwal(slotId);
      setA({ jenis, keperluan, penyedia, mulai, berakhir, penerima, kontak, nomor, nilai, ...d });
      setAsuransiSiap(true);
    })().catch((e) => !batal && setErr(pesanError(e)));
    return () => {
      batal = true;
    };
  }, [asuransi, siap, asuransiSiap, idLama, draftKey, slotId]);

  // Isi awal form sekali per slot, setelah data ruang siap (siap hanya true di browser, jadi localStorage aman).
  const [dimuat, setDimuat] = useState<string | null>(null);
  if (siap && dimuat !== draftKey) {
    setDimuat(draftKey);
    const d = localStorage.getItem(draftKey);
    setM(d ? JSON.parse(d) : pos?.arsip ? { ...KOSONG, ...pos.arsip } : KOSONG);
  }

  const wajib = [m.judul, m.anggota_terkait, m.lokasi, m.pemegang, m.tanggal_dokumen, m.bentuk?.length ? "x" : ""];
  const terisi = wajib.filter(Boolean).length;
  const adaIsi = Object.values(m).some((v) => typeof v === "string" && ISI_TERLARANG.test(v));
  const cek = useMemo(
    () => [
      { ok: true, teks: perbarui ? `Slot ${slotId} sudah terisi dan akan diperbarui (isi lama tetap di riwayat)` : `Slot ${slotId} masih kosong` },
      { ok: true, teks: `Ruang ${id_ruang} sesuai hak aksesmu` },
      { ok: terisi === 6, teks: `${terisi} dari 6 elemen wajib terisi` },
      { ok: !m.tanggal_dokumen || m.tanggal_dokumen <= hariIniWIB(), teks: "Tanggal dokumen valid (tidak di masa depan)" },
      { ok: !adaIsi, teks: "Tidak ada isi dokumen terdeteksi" },
    ],
    [perbarui, slotId, id_ruang, terisi, m.tanggal_dokumen, adaIsi],
  );

  if (!slot) return <ErrorText>Slot {slotId} tidak dikenal.</ErrorText>;
  if (!siap) return <Loading />;

  const set = (k: keyof MetadataArsip) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setM({ ...m, [k]: e.target.value });

  async function pilihBerkas(e: React.ChangeEvent<HTMLInputElement>) {
    const el = e.target;
    const f = el.files?.[0];
    setBerkas(null);
    setErrBerkas("");
    if (!f) return;
    try {
      const g = galatUkuran(f.size); // sebelum dibaca ke memori
      if (g) throw new Error(g);
      const bytes = new Uint8Array(await f.arrayBuffer());
      const mime = periksaBerkas(f.name, bytes);
      await (await import("@/controllers/watermark")).kePdf(bytes, mime); // tolak berkas yang nanti tidak bisa diberi watermark
      setBerkas({ nama: f.name, mime, bytes });
    } catch (e) {
      el.value = "";
      setErrBerkas(pesanError(e));
    }
  }

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (cek.some((c) => !c.ok)) return setErr("Lengkapi kolom wajib dan hapus isi dokumen sebelum menyimpan.");
    const g = asuransi && (asuransiSiap ? galatAsuransi(slotId, a) : "Data asuransi belum selesai dimuat.");
    if (g) return setErr(g);
    setBusy(true);
    setErr("");
    try {
      await simpanArsip({ user: profile!, id_slot: slotId, arsip: pos?.arsip, versi: lama, metadata: m, visibilitas, asuransi: asuransi ? a : undefined, berkas, kemajuan: setKemajuan });
      localStorage.removeItem(draftKey);
      localStorage.removeItem(`${draftKey}-asuransi`);
      router.push(`/kepala/arsip?kategori=${slot!.kategori}`);
    } catch (e) {
      setErr(pesanError(e));
      setBusy(false);
      setKemajuan(null);
    }
  }

  return (
    <>
      <PageHeader
        title={`${perbarui ? "Perbarui Arsip" : "Isi Arsip"} ${slotId}`}
        subtitle={`${slot.kategori} › ${slot.nama}`}
      />
      <Breadcrumb back={`/kepala/arsip?kategori=${slot.kategori}`} items={[{ label: "Arsip & Slot", href: "/kepala/arsip" }, { label: slot.kategori, href: `/kepala/arsip?kategori=${slot.kategori}` }, { label: slotId }]} />

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_300px]">
        <Card>
          <form onSubmit={simpan} className="space-y-5">
            <h2 className="text-lg font-semibold">Metadata arsip</h2>
            <p className="flex items-start gap-2 rounded-xl bg-pending-bg px-4 py-3 text-sm text-pending">
              <LuTriangleAlert className="mt-0.5 size-4 shrink-0" /> Isi keterangan dokumennya saja. Jangan ketik nomor NIK, nomor KK, atau nilai aset. Dokumennya cukup diunggah sebagai berkas.{asuransi && " Nomor polis dan nilai pertanggungan diisi di bagian Data asuransi."}
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Kategori" icon={LuLock} value={slot.kategori} disabled />
              <Input label="Slot" icon={LuLock} value={`${slotId} ${slot.nama}`} disabled />
              <Input label="Judul arsip *" name="judul" icon={LuFileText} value={m.judul} onChange={set("judul")} placeholder="mis. Akta Kematian Kakek (indeks)" maxLength={200} required />
              <Input label="Anggota terkait *" name="anggota" icon={LuUser} value={m.anggota_terkait} onChange={set("anggota_terkait")} placeholder="mis. Kakek dari pihak ayah" maxLength={200} required />
              <Input label="Lokasi penyimpanan fisik *" name="lokasi" icon={LuHouse} value={m.lokasi} onChange={set("lokasi")} placeholder="mis. Lemari arsip, rumah" maxLength={200} required />
              <Input label="Pemegang dokumen *" name="pemegang" icon={LuUser} value={m.pemegang} onChange={set("pemegang")} placeholder="mis. Ibu" maxLength={200} required />
              <Input label="Tanggal dokumen *" name="tanggal" type="date" icon={LuCalendar} value={m.tanggal_dokumen} onChange={set("tanggal_dokumen")} required />
              <Input label="Tanggal acuan (WIB)" icon={LuClock} value={fmtWaktu(new Date().toISOString())} disabled />
            </div>
            <div>
              <Label>Bentuk yang tersedia *</Label>
              <div className="flex flex-wrap gap-2">
                {BENTUK.map((b) => {
                  const on = m.bentuk?.includes(b);
                  return (
                    <button
                      type="button"
                      key={b}
                      aria-pressed={on}
                      onClick={() => setM({ ...m, bentuk: on ? m.bentuk!.filter((x) => x !== b) : [...(m.bentuk ?? []), b] })}
                      className={`h-10 rounded-full px-4 text-sm font-medium ${on ? "bg-primary-500 text-white" : "border border-neutral-200 bg-white text-neutral-600"}`}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>
            </div>
            {asuransi && <FormAsuransi id_slot={slotId} value={a} onChange={setA} disabled={busy || !asuransiSiap} />}
            <PilihVisibilitas value={visibilitas} onChange={setPilihan} />
            <div>
              <Label htmlFor="berkas">Berkas dokumen (opsional)</Label>
              <input
                id="berkas"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                disabled={busy}
                onChange={pilihBerkas}
                aria-describedby="ket-berkas"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-2 text-sm file:mr-3 file:h-9 file:rounded-lg file:border-0 file:bg-primary-50 file:px-4 file:font-semibold file:text-primary-600"
              />
              <p id="ket-berkas" className="mt-2 text-xs text-neutral-600">
                PDF, JPG, atau PNG, maksimal 5 MB. Anggota hanya bisa mengunduh salinan ber-watermark.
                {lama?.id_berkas && !berkas && " Kalau tidak memilih berkas baru, berkas sebelumnya tetap dipakai."}
              </p>
              {berkas && (
                <p className="mt-2 flex items-center gap-2 text-sm">
                  <LuFileText className="size-4 shrink-0 text-primary-500" />
                  <span className="min-w-0 truncate font-medium">{berkas.nama}</span>
                  <span className="shrink-0 text-neutral-600">{fmtUkuran(berkas.bytes.length)}</span>
                </p>
              )}
              {kemajuan !== null && (
                <div className="mt-2 space-y-1">
                  <ProgressBar value={kemajuan} />
                  <p className="text-xs text-neutral-600">{kemajuan < 100 ? `Mengunggah ${Math.round(kemajuan)}%` : "Unggahan selesai, menyimpan data…"}</p>
                </div>
              )}
              <ErrorText>{errBerkas}</ErrorText>
            </div>
            <TextArea label="Catatan (opsional)" name="catatan" maxLength={2000} value={m.catatan} onChange={set("catatan")} placeholder="mis. Dibutuhkan untuk administrasi waris keluarga." />
            <ErrorText>{err}</ErrorText>
            {info && <p className="text-sm text-approved">{info}</p>}
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="ghost" href={`/kepala/arsip?kategori=${slot.kategori}`}>
                Batal
              </Button>
              <Button
                variant="soft"
                onClick={() => {
                  localStorage.setItem(draftKey, JSON.stringify(m));
                  // nomor dan nilai (undefined = dibuang JSON) tidak ditinggal di perangkat
                  if (asuransi) localStorage.setItem(`${draftKey}-asuransi`, JSON.stringify({ ...a, nomor: undefined, nilai: undefined }));
                  setInfo(`Draft tersimpan di perangkat ini sampai kamu keluar, tanpa berkas yang dipilih${asuransi ? ", nomor polis, dan nilai pertanggungan" : ""}.`);
                }}
              >
                Simpan draft
              </Button>
              <Button type="submit" disabled={busy}>
                <LuSave className="size-4" /> {busy ? "Menyimpan…" : "Simpan"}
              </Button>
            </div>
          </form>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-lg font-semibold">Validasi otomatis</h2>
            <ul className="space-y-3 text-sm">
              {cek.map((c) => (
                <li key={c.teks} className="flex items-start gap-2">
                  {c.ok ? <LuCircleCheck className="mt-0.5 size-4 shrink-0 text-approved" /> : <LuCircleX className="mt-0.5 size-4 shrink-0 text-accent-red" />}
                  {c.teks}
                </li>
              ))}
            </ul>
          </Card>
          <div className="rounded-[20px] bg-primary-500 p-6 text-white">
            <h2 className="text-lg font-semibold">Setelah disimpan</h2>
            <p className="mt-2 text-sm opacity-95">
              Dokumen langsung tersimpan{perbarui && ", dan isi lamanya tetap ada di riwayat"}. {visibilitas === "Dibagikan" ? "Anggota yang punya akses langsung bisa melihatnya." : "Hanya kamu yang bisa melihatnya."}
            </p>
            <Mascot size={90} className="mt-4" />
          </div>
        </div>
      </div>
    </>
  );
}
