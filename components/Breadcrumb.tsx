import Link from "next/link";
import { LuArrowLeft, LuChevronRight } from "react-icons/lu";

export function Breadcrumb({ back, backLabel = "Kembali", items }: { back: string; backLabel?: string; items: { label: string; href?: string }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" aria-label="Breadcrumb">
      <Link href={back} className="flex items-center gap-2 font-medium text-neutral-600 hover:text-primary-600">
        <LuArrowLeft className="size-4" />
        {backLabel}
      </Link>
      <span className="flex flex-wrap items-center gap-2 text-neutral-600">
        {items.map((it, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <LuChevronRight className="size-4 text-neutral-400" />}
            {it.href ? (
              <Link href={it.href} className="hover:text-primary-600">
                {it.label}
              </Link>
            ) : (
              <span className="font-semibold text-primary-600">{it.label}</span>
            )}
          </span>
        ))}
      </span>
    </nav>
  );
}
