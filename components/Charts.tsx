"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuArrowUp, LuChevronRight } from "react-icons/lu";
import { harianKeWaktu } from "@/controllers/filterBI";
import { drillWaktu, LEVEL } from "@/controllers/ruangController";
import type { DeretHarian } from "@/models/statsTypes";
import { Button } from "./Button";
import { ProgressBar } from "./ProgressBar";

export function Donut({ value, size = 120 }: { value: number; size?: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${value}%`}>
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth="14" className="stroke-primary-100" />
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth="14" strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 50 50)" className="stroke-primary-500" />
      <text x="50" y="56" textAnchor="middle" className="fill-neutral-900 text-[18px] font-semibold">
        {value}%
      </text>
    </svg>
  );
}

export function DonatBagian({ judul, items, tengah, ket }: { judul: string; items: { label: string; value: number; color: string }[]; tengah: string; ket: string }) {
  const total = items.reduce((a, i) => a + i.value, 0) || 1;
  const R = 40, C = 2 * Math.PI * R;
  const mulai = items.map((_, n) => items.slice(0, n).reduce((a, i) => a + i.value, 0));
  return (
    <div>
      <svg viewBox="0 0 100 100" className="mx-auto w-44" role="img" aria-label={`${judul}: ${items.map((i) => `${i.label} ${i.value}`).join(", ")}`}>
        {items.map((i, n) => (
          <circle key={i.label} cx="50" cy="50" r={R} fill="none" stroke={i.color} strokeWidth="13" strokeDasharray={`${(i.value / total) * C} ${C}`} strokeDashoffset={-(mulai[n] / total) * C} transform="rotate(-90 50 50)">
            <title>{`${i.label}: ${i.value.toLocaleString("id-ID")}`}</title>
          </circle>
        ))}
        <text x="50" y="51" textAnchor="middle" className="fill-neutral-900 text-[16px] font-bold">
          {tengah}
        </text>
        <text x="50" y="61" textAnchor="middle" className="fill-neutral-600 text-[7px]">
          {ket}
        </text>
      </svg>
      <ul className="mt-4 space-y-2 text-sm">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: i.color }} />
            <span className="text-neutral-600">{i.label}</span>
            <span className="ml-auto font-semibold">{i.value.toLocaleString("id-ID")}</span>
            <span className="w-10 text-right text-xs text-neutral-600">{Math.round((100 * i.value) / total)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Kolom({ judul, data, seri }: { judul: string; data: { label: string; nilai: number[] }[]; seri: { nama: string; color: string }[] }) {
  const total = data.map((d) => d.nilai.reduce((a, n) => a + n, 0));
  const max = Math.max(1, ...total);
  return (
    <div>
      {seri.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
          {seri.map((s) => (
            <span key={s.nama} className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              {s.nama}
            </span>
          ))}
        </div>
      )}
      <ul className="flex h-52 items-end gap-2" aria-label={judul}>
        {data.map((d, i) => (
          <li key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1 text-xs" title={`${d.label}: ${seri.map((s, k) => `${s.nama} ${d.nilai[k]}`).join(", ")}`}>
            <span className="flex w-full min-h-0 flex-1 flex-col items-center justify-end gap-1">
              <span className="font-semibold">{total[i].toLocaleString("id-ID")}</span>
              {/* 85%: sisakan tempat untuk angka di atas kolom tertinggi */}
              <span className="flex w-full max-w-14 flex-col-reverse overflow-hidden rounded-t-lg" style={{ height: `${(85 * total[i]) / max}%` }}>
                {d.nilai.map((n, k) => (
                  <span key={k} style={{ background: seri[k].color, flexGrow: n, flexBasis: 0 }} />
                ))}
              </span>
            </span>
            <span className="w-full text-center text-[11px] text-neutral-600">{d.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Daftar batang horizontal: label, nilai di kanan, bar berwarna. `max` tetap (mis. 100 untuk persen); default = nilai terbesar.
 *  `onPick` membuat tiap baris bisa diklik (drill-down). */
export function BarList({ items, max: maxTetap, onPick }: { items: { label: string; value: number; display: string; color: string }[]; max?: number; onPick?: (label: string) => void }) {
  const max = maxTetap ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-4">
      {items.map((i) => {
        const isi = (
          <>
            <div className="mb-2 flex justify-between text-sm">
              <span className={onPick ? "font-medium text-primary-600" : "text-neutral-600"}>{i.label}</span>
              <span className="flex items-center gap-1 font-semibold">
                {i.display}
                {onPick && <LuChevronRight className="size-4 text-neutral-400" />}
              </span>
            </div>
            <ProgressBar value={(100 * i.value) / max} color={i.color} />
          </>
        );
        return (
          <li key={i.label}>
            {onPick ? (
              <button type="button" onClick={() => onPick(i.label)} aria-label={`${i.label}: ${i.display}. Lihat rincian`} className="-m-2 block w-[calc(100%+1rem)] rounded-xl p-2 text-left hover:bg-neutral-50">
                {isi}
              </button>
            ) : (
              isi
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Breadcrumb level drill + tombol naik satu level. Level di bawah `minLevel` dikunci (mis. oleh filter halaman). */
export function DrillCrumbs({ crumbs, level, minLevel = 0, naik = "Naik satu level", onPilih }: { crumbs: string[]; level: number; minLevel?: number; naik?: string; onPilih: (level: number) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Button variant="soft" className="h-9" disabled={level <= minLevel} onClick={() => onPilih(level - 1)}>
        <LuArrowUp className="size-4" /> {naik}
      </Button>
      <nav aria-label="Level drill" className="flex flex-wrap items-center gap-2">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <LuChevronRight className="size-4 text-neutral-400" />}
            <button
              type="button"
              disabled={i > level || i < minLevel}
              aria-current={i === level ? "step" : undefined}
              onClick={() => onPilih(i)}
              className={`h-9 rounded-full px-4 text-sm font-medium ${i === level ? "bg-primary-500 text-white" : "border border-neutral-200 bg-white text-neutral-600 disabled:opacity-60"}`}
            >
              {c}
            </button>
          </span>
        ))}
      </nav>
    </div>
  );
}

const WARNA_SERI = ["bg-primary-500", "bg-accent-green"];

/** Grafik batang vertikal satu/dua seri; pada satu seri batang tertinggi disorot. */
function Bars({ data, onPick, seri }: { data: { label: string; jumlah: number[] }[]; onPick?: (label: string) => void; seri: string[] }) {
  const max = Math.max(1, ...data.flatMap((d) => d.jumlah));
  return (
    <div className="flex h-48 items-end gap-2 overflow-x-auto sm:gap-3">
      {data.map((d) => (
        <button
          key={d.label}
          type="button"
          disabled={!onPick || !d.jumlah.some(Boolean)}
          onClick={() => onPick?.(d.label)}
          className="flex h-full min-w-8 flex-1 flex-col items-center justify-end gap-1 text-xs disabled:cursor-default"
          aria-label={`${d.label}: ${d.jumlah.map((n, i) => `${seri[i] ? `${seri[i]} ` : ""}${n}`).join(", ")}`}
        >
          <span className="font-semibold whitespace-nowrap">{d.jumlah.map((n) => n.toLocaleString("id-ID")).join(" / ")}</span>
          <span className="flex w-full flex-1 items-end gap-0.5">
            {d.jumlah.map((n, i) => (
              <span
                key={i}
                className={`flex-1 rounded-t-lg ${d.jumlah.length > 1 ? WARNA_SERI[i] : n === max ? "bg-primary-500" : "bg-primary-200"}`}
                style={{ height: `${Math.max(4, (n / max) * 100)}%` }}
              />
            ))}
          </span>
          <span className="text-neutral-600">{d.label}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Drill-down tahun -> kuartal -> bulan -> tanggal. Sumber: daftar waktu kejadian (`waktu`, sisi Kepala) atau
 * agregat harian anonim (`harian`, Superrole: dua seri pengajuan & keputusan). `akar` = level awal yang dikunci filter halaman.
 * `detail` = alamat halaman drill-through untuk jalur yang sedang dibuka (dan untuk satu tanggal saat batangnya diklik).
 */
export function DrillChart({ waktu, harian, akar = [], detail }: { waktu?: string[]; harian?: DeretHarian; akar?: string[]; detail?: (jalur: string[]) => string }) {
  const router = useRouter();
  const [path, setPath] = useState<string[]>(akar);
  const h = harian && harianKeWaktu(harian);
  const seri = h ? [{ nama: "Pengajuan", b: h.pengajuan }, { nama: "Keputusan", b: h.keputusan }] : [{ nama: "", b: undefined }];
  const hasil = seri.map((x) => drillWaktu(h ? h.waktu : (waktu ?? []), path, x.b));
  const data = hasil[0].map((b, i) => ({ label: b.label, jumlah: hasil.map((r) => r[i].jumlah) }));
  const crumbs = [path[0] ? `Tahun ${path[0]}` : "Tahun", path[1] ?? "Kuartal", path[2] ?? "Bulan", "Tanggal"];
  return (
    <div>
      <DrillCrumbs crumbs={crumbs} level={path.length} minLevel={akar.length} naik={detail && "Drill up"} onPilih={(i) => setPath(path.slice(0, i))} />
      {h && (
        <div className="mb-2 flex justify-end gap-4 text-xs text-neutral-600">
          {seri.map((x, i) => (
            <span key={x.nama} className="flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${WARNA_SERI[i]}`} />
              {x.nama}
            </span>
          ))}
        </div>
      )}
      <Bars data={data} seri={seri.map((x) => x.nama)} onPick={path.length < 3 ? (l) => setPath([...path, l]) : detail && ((l) => router.push(detail([...path, l])))} />
      {detail && (
        <Button variant="soft" className="mt-4 h-9" href={detail(path)}>
          Drill through: {path.length ? path.slice().reverse().join(" ") : "semua periode"} <LuChevronRight className="size-4" />
        </Button>
      )}
      <p className="mt-3 text-xs text-neutral-600">
        Level: {LEVEL[path.length]}.{" "}
        {path.length === 3 ? (detail ? "Klik batang tanggal untuk membuka detailnya." : "Level terdalam.") : detail ? "Klik batang untuk drill down." : "Klik batang untuk masuk ke level berikutnya, dan Naik satu level untuk kembali."}
      </p>
    </div>
  );
}

/** Grafik garis berskala nol: legenda, label nilai di titik terakhir, tooltip per kolom. */
export function LineChart({ judul, labels, series }: { judul: string; labels: string[]; series: { name: string; color: string; values: number[] }[] }) {
  const W = 640, H = 260, L = 36, R = 36, T = 20, B = 28;
  const puncak = Math.max(4, ...series.flatMap((s) => s.values));
  const pangkat = 10 ** Math.floor(Math.log10(puncak / 4));
  const langkah = [1, 2, 2.5, 5, 10].map((k) => k * pangkat).find((k) => k * 4 >= puncak && Number.isInteger(k)) ?? Math.ceil(puncak / 4);
  const max = langkah * 4;
  const n = labels.length;
  const x = (i: number) => (n === 1 ? W / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v: number) => H - B - (v / max) * (H - T - B);
  const lebar = (W - L - R) / Math.max(1, n - 1);
  return (
    <div>
      <div className="mb-2 flex flex-wrap justify-end gap-4 text-xs text-neutral-600">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px]" role="img" aria-label={judul}>
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line x1={L} x2={W - R} y1={y(k * langkah)} y2={y(k * langkah)} className="stroke-neutral-100" />
            <text x={L - 8} y={y(k * langkah) + 4} textAnchor="end" className="fill-neutral-600 text-[11px]">
              {k * langkah}
            </text>
          </g>
        ))}
        {series.map((s, si) => (
          <g key={s.name}>
            <polyline fill="none" stroke={s.color} strokeWidth={2} points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={s.color} stroke="white" strokeWidth={2} />
            ))}
            {/* label hanya di titik terakhir; dilewati bila menimpa label seri sebelumnya (nilainya tetap ada di tooltip) */}
            {series.slice(0, si).every((o) => Math.abs(y(o.values[n - 1]) - y(s.values[n - 1])) >= 13) && (
              <text x={x(n - 1) + 8} y={y(s.values[n - 1]) + 4} className="fill-neutral-900 text-[12px] font-semibold">
                {s.values[n - 1]}
              </text>
            )}
          </g>
        ))}
        {labels.map((l, i) => (
          <g key={l} className="group">
            <text x={x(i)} y={H - 8} textAnchor="middle" className="fill-neutral-600 text-[11px]">
              {l}
            </text>
            <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} className="stroke-neutral-400 opacity-0 group-hover:opacity-100" />
            <rect x={x(i) - lebar / 2} y={0} width={lebar} height={H} fill="transparent">
              <title>{`${l}\n${series.map((s) => `${s.name}: ${s.values[i]}`).join("\n")}`}</title>
            </rect>
          </g>
        ))}
      </svg>
      </div>
    </div>
  );
}

export function Scatter({ points }: { points: [number, number][] }) {
  const max = Math.ceil(Math.max(1, ...points.flat()) / 6) * 6;
  const S = 300, P = 28;
  const s = (v: number) => P + (v / max) * (S - 2 * P);
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[520px]" role="img" aria-label="Aktual vs prediksi">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={P} x2={S - P} y1={S - s(f * max)} y2={S - s(f * max)} className="stroke-neutral-100" />
          <text x={P - 4} y={S - s(f * max) + 3} textAnchor="end" className="fill-neutral-400 text-[8px]">
            {Math.round(f * max)}
          </text>
          <text x={s(f * max)} y={S - P + 10} textAnchor="middle" className="fill-neutral-400 text-[8px]">
            {Math.round(f * max)}
          </text>
        </g>
      ))}
      <line x1={s(0)} y1={S - s(0)} x2={s(max)} y2={S - s(max)} strokeDasharray="4 3" className="stroke-accent-orange" strokeWidth={1.5} />
      <text x={s(max) - 4} y={S - s(max) - 4} textAnchor="end" className="fill-neutral-600 text-[9px]">
        y = x
      </text>
      {points.map(([a, p], i) => (
        <circle key={i} cx={s(a)} cy={S - s(Math.min(p, max))} r={3} className="fill-primary-500" opacity={0.8}>
          <title>{`Aktual ${a} jam, prediksi ${p} jam`}</title>
        </circle>
      ))}
      <text x={S - P} y={S - 5} textAnchor="end" className="fill-neutral-600 text-[9px]">
        Aktual (jam) →
      </text>
      <text x={P + 2} y={P - 10} className="fill-neutral-600 text-[9px]">
        ↑ Prediksi (jam)
      </text>
    </svg>
  );
}

/** Dendrogram dari scipy (icoord/dcoord) dengan garis potong. */
export function Dendrogram({ icoord, dcoord, cut }: { icoord: number[][]; dcoord: number[][]; cut: number }) {
  const xs = icoord.flat(), ys = dcoord.flat();
  const [x0, x1, y1] = [Math.min(...xs), Math.max(...xs), Math.max(...ys, cut)];
  const W = 400, H = 160, P = 8;
  const fx = (v: number) => P + ((v - x0) / (x1 - x0 || 1)) * (W - 2 * P);
  const fy = (v: number) => H - P - (v / y1) * (H - 2 * P);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Dendrogram Ward">
      {icoord.map((ic, i) => (
        <polyline key={i} fill="none" className="stroke-primary-500" strokeWidth={1.5} points={ic.map((x, j) => `${fx(x)},${fy(dcoord[i][j])}`).join(" ")} />
      ))}
      <line x1={0} x2={W} y1={fy(cut)} y2={fy(cut)} className="stroke-accent-orange" strokeWidth={1.5} />
    </svg>
  );
}
