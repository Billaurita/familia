import Image from "next/image";

export function Mascot({ size = 96, className = "" }: { size?: number; className?: string }) {
  return <Image src="/mascot.png" alt="Fami, maskot Familia" width={size} height={Math.round(size * 1.13)} className={className} />;
}
