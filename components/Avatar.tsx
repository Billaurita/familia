import { inisial } from "@/lib/format";

const WARNA = ["bg-accent-orange", "bg-accent-green", "bg-primary-700", "bg-primary-500", "bg-dokumen"];

export function Avatar({ nama, size = "size-10" }: { nama: string; size?: string }) {
  const c = WARNA[[...nama].reduce((s, ch) => s + ch.charCodeAt(0), 0) % WARNA.length];
  return <span className={`grid shrink-0 place-items-center rounded-full text-xs font-semibold text-white ${size} ${c}`}>{inisial(nama)}</span>;
}
