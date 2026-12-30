import Link from "next/link";
import { LuFileText, LuGem, LuGitBranch, LuHeart } from "react-icons/lu";
import type { IconType } from "react-icons";
import type { Kategori } from "@/models/types";
import { ProgressBar } from "./ProgressBar";

const KAT_STYLE: Record<Kategori, { bg: string; text: string; icon: IconType }> = {
  Silsilah: { bg: "bg-silsilah", text: "text-silsilah", icon: LuGitBranch },
  Dokumen: { bg: "bg-dokumen", text: "text-dokumen", icon: LuFileText },
  Aset: { bg: "bg-aset", text: "text-aset", icon: LuGem },
  Kenangan: { bg: "bg-kenangan", text: "text-kenangan", icon: LuHeart },
};

export function KatIcon({ kategori, size = "size-10" }: { kategori: Kategori; size?: string }) {
  const s = KAT_STYLE[kategori];
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl text-white ${size} ${s.bg}`}>
      <s.icon className="size-1/2" />
    </span>
  );
}

export function CategoryTile({ kategori, title, note, tag, progress, href }: { kategori: Kategori; title?: string; note: string; tag: string; progress?: number; href?: string }) {
  const s = KAT_STYLE[kategori];
  const body = (
    <div className={`flex h-full flex-col rounded-[20px] p-3 text-white sm:p-4 ${s.bg} transition hover:brightness-105`}>
      <div className="flex items-start justify-between gap-1">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/95">
          <s.icon className={`size-5 ${s.text}`} />
        </span>
        <span className="rounded-full bg-white/25 px-2 py-1 text-[11px] font-semibold whitespace-nowrap sm:px-2.5">{tag}</span>
      </div>
      <p className="mt-4 text-lg font-semibold">{title ?? kategori}</p>
      <p className="mt-1 text-sm opacity-90">{note}</p>
      {progress !== undefined && (
        <div className="mt-3">
          <ProgressBar value={progress} color="bg-white" track="bg-white/30" />
        </div>
      )}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
