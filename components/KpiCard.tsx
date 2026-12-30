import Link from "next/link";
import type { IconType } from "react-icons";
import { LuArrowRight } from "react-icons/lu";

type Props = { icon: IconType; label: string; value: React.ReactNode; note?: React.ReactNode; href?: string; bantu?: string };

/** Kartu angka utama; dengan `href` seluruh kartu jadi tautan dan `bantu` menjelaskan tujuannya. */
export function KpiCard({ icon: Icon, label, value, note, href, bantu }: Props) {
  const cls = "rounded-[20px] bg-white p-5 shadow-card";
  const isi = (
    <>
      <div className="flex items-center gap-2 text-[13px] text-neutral-600">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-500">
          <Icon className="size-5" />
        </span>
        {label}
      </div>
      <p className="mt-4 text-[26px] leading-9 font-bold sm:text-3xl">{value}</p>
      {note && <p className="mt-2 text-xs text-neutral-600">{note}</p>}
      {href && bantu && (
        <p className="mt-auto flex items-center gap-1 pt-3 text-xs font-medium text-primary-600 group-hover:underline">
          {bantu} <LuArrowRight className="size-3.5" aria-hidden />
        </p>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={`group flex h-full cursor-pointer flex-col transition hover:ring-2 hover:ring-primary-200 ${cls}`}>
      {isi}
    </Link>
  ) : (
    <div className={cls}>{isi}</div>
  );
}
