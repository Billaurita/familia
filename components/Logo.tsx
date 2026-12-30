import Link from "next/link";
import { LuHeart, LuHouse } from "react-icons/lu";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Familia beranda">
      <span className="relative grid size-10 place-items-center rounded-xl bg-primary-500 text-white">
        <LuHouse className="size-6" />
        <LuHeart className="absolute size-2.5 translate-y-1 fill-accent-orange text-accent-orange" />
      </span>
      <span className="text-2xl font-bold text-primary-600">Familia</span>
    </Link>
  );
}
