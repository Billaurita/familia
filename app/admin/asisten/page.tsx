"use client";

import { useEffect, useRef, useState } from "react";
import { LuBot, LuDatabase, LuExternalLink, LuFilter, LuRotateCcw, LuSend } from "react-icons/lu";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { MAKS_GILIRAN, MAKS_PESAN, type Penjawab } from "@/controllers/aiBI";
import { RUANG_DEMO } from "@/controllers/arsipBI";
import { useAuth } from "@/controllers/AuthProvider";
import { SARAN_BI, type JawabanBI, type KonteksBI } from "@/controllers/chatBI";
import { labelFilter, queryFilter } from "@/controllers/filterBI";
import { useFilterBI } from "@/controllers/useFilterBI";

type Pesan = { dari: "user"; teks: string } | ({ dari: "bot"; oleh?: Penjawab } & Pick<JawabanBI, "teks" | "kueri" | "tidakTersedia" | "tautan">);

const UKURAN_LABEL: Record<string, string> = {
  menunggu: "Pengajuan menunggu",
  kosong: "Slot kosong",
  durasi: "Durasi keputusan",
  usia: "Usia pembaruan",
  revisi: "Revisi",
  disetujui: "Disetujui",
  ruang: "Jumlah ruang",
  model: "Akurasi model",
  cluster: "Kelompok ruang",
  kelengkapan: "Kelengkapan",
};

export default function AsistenBIPage() {
  const { user } = useAuth();
  const { f, aktif, ubah, reset } = useFilterBI();
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [ctx, setCtx] = useState<KonteksBI>({});
  const [input, setInput] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  // blok, bukan arrow ringkas: scrollIntoView di Chrome baru mengembalikan Promise, dan useEffect hanya boleh mengembalikan fungsi pembersih
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [pesan]);

  async function tanya(q: string) {
    q = q.trim();
    if (!q || sibuk || !user) return;
    const riwayat = pesan.slice(-MAKS_GILIRAN).map(({ dari, teks }) => ({ dari, teks }));
    setPesan((p) => [...p, { dari: "user", teks: q }]);
    setInput("");
    setSibuk(true);
    try {
      const r = await fetch("/api/bi-chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ pertanyaan: q, riwayat, konteks: ctx, filter: queryFilter(f) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.pesan);
      setCtx(j.konteks);
      // filter hasil pertanyaan lanjutan ditulis ke URL: tetap satu sumber filter dengan Ringkasan Sistem
      if (queryFilter(j.f) !== queryFilter(f)) ubah(j.f);
      setPesan((p) => [...p, { dari: "bot", teks: j.teks, kueri: j.kueri, tidakTersedia: j.tidakTersedia, tautan: j.tautan, oleh: j.oleh }]);
    } catch (e) {
      setPesan((p) => [...p, { dari: "bot", tidakTersedia: true, teks: e instanceof TypeError || e instanceof SyntaxError ? "Tidak bisa menghubungi server. Coba lagi." : (e as Error).message }]);
    } finally {
      setSibuk(false);
    }
  }

  const resetKonteks = () => {
    setCtx({});
    reset();
  };

  return (
    <>
      <PageHeader title="Chatbot BI" subtitle="Tanya angka di dashboard. AI menjawab dari data simulasi" />
      {/* desktop: kartu setinggi layar, jadi yang bergulir hanya percakapan dan kotak tulis selalu terlihat */}
      <Card className="flex min-h-[calc(100dvh-220px)] flex-col lg:h-[calc(100dvh-172px)] lg:min-h-[500px]">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-neutral-50 p-3 text-[13px]">
          <LuFilter className="size-4" /> <b>Konteks aktif:</b>
          <span className="rounded-full bg-primary-500 px-3 py-1.5 text-white">{ctx.lingkup === "demo" ? `Ruang ${RUANG_DEMO}` : "Agregat semua ruang"}</span>
          {labelFilter(f)
            .split(", ")
            .map((x) => (
              <span key={x} className={`rounded-full px-3 py-1.5 ${x.startsWith("Semua") ? "border border-neutral-200 bg-white" : "bg-primary-500 text-white"}`}>
                {x}
              </span>
            ))}
          {ctx.ukuran && <span className="rounded-full border border-neutral-200 bg-white px-3 py-1.5">Ukuran: {UKURAN_LABEL[ctx.ukuran]}</span>}
          {(aktif || ctx.ukuran || ctx.lingkup) && (
            <Button variant="ghost" className="ml-auto h-8 px-3" onClick={resetKonteks}>
              <LuRotateCcw className="size-4" /> Reset konteks
            </Button>
          )}
        </div>

        <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto" aria-live="polite">
          {pesan.length === 0 && (
            <div className="m-auto max-w-2xl py-2 text-center">
              <p className="text-lg font-semibold">Mau tanya apa?</p>
              <p className="mt-1 text-sm text-neutral-600">Coba &quot;Berapa arsip yang menunggu?&quot;, lalu lanjutkan dengan &quot;Kalau hanya Dokumen?&quot;.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SARAN_BI.map((s) => (
                  <button key={s} disabled={sibuk} onClick={() => tanya(s)} className="rounded-full border border-neutral-200 px-4 py-2 text-[13px] text-neutral-600 hover:bg-neutral-50 disabled:opacity-50">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {pesan.map((m, i) =>
            m.dari === "user" ? (
              <p key={i} className="ml-auto w-fit max-w-[min(85%,42rem)] rounded-2xl rounded-br-md bg-primary-500 px-4 py-3 text-sm text-white">
                {m.teks}
              </p>
            ) : (
              <div key={i} className="flex max-w-[min(90%,48rem)] gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-500 text-white">
                  <LuBot className="size-4" />
                </span>
                <div className={`rounded-2xl rounded-tl-md px-4 py-3 text-sm ${m.tidakTersedia ? "bg-pending-bg text-pending" : "bg-neutral-50"}`}>
                  <p className="whitespace-pre-line">{m.teks}</p>
                  {m.kueri && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[11px] text-neutral-600">
                      <LuDatabase className="mt-0.5 size-3 shrink-0" /> <span>Kueri yang dipakai: {m.kueri}</span>
                    </p>
                  )}
                  {m.tautan && (
                    <Button variant="soft" className="mt-2 h-8 px-3 text-xs" href={m.tautan.href}>
                      {m.tautan.label} <LuExternalLink className="size-3.5" />
                    </Button>
                  )}
                  {m.oleh && <p className="mt-2 text-[11px] text-neutral-600">Dijawab oleh: {m.oleh}</p>}
                </div>
              </div>
            ),
          )}
          {sibuk && <p className="text-sm text-neutral-600">Fami sedang menyusun jawaban…</p>}
          <div ref={end} />
        </div>

        <form
          className="mt-4 flex gap-2 rounded-2xl bg-neutral-50 p-2"
          onSubmit={(e) => {
            e.preventDefault();
            tanya(input);
          }}
        >
          <input value={input} maxLength={MAKS_PESAN} onChange={(e) => setInput(e.target.value)} aria-label="Pertanyaan" placeholder="Tulis pertanyaanmu…" className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none" />
          <Button type="submit" disabled={sibuk || !input.trim()}>
            Kirim <LuSend className="size-4" />
          </Button>
        </form>
        <p className="mt-2 px-2 text-xs text-neutral-600">Pertanyaanmu dan angka gabungan dikirim ke Gemini atau OpenRouter. Jangan tulis data pribadi di sini.</p>
      </Card>
    </>
  );
}
