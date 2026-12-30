import Image from "next/image";
import { LuFolder } from "react-icons/lu";
import { SLOT_APLIKASI } from "@/models/slotAplikasi";
import { SLOTS } from "@/models/slots";
import { Logo } from "./Logo";

export function AuthLayout({ title, subtitle, home = "/login", children }: { title?: string; subtitle?: string; home?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-primary-100 to-neutral-50 p-4 sm:p-8 short:sm:p-4">
      <div className="grid w-full max-w-[1200px] overflow-hidden rounded-[32px] bg-white p-4 shadow-card lg:grid-cols-2 short:lg:h-[calc(100dvh-2rem)] short:lg:grid-rows-1">
        {/* kolom form bisa digulir sendiri bila layar tetap terlalu pendek; ilustrasi tetap terlihat */}
        <div className="flex flex-col justify-center-safe px-4 py-8 short:py-4 sm:px-10 lg:overflow-y-auto lg:px-[72px]">
          <Logo href={home} />
          {title && <h1 className="mt-8 text-[32px] leading-[42px] font-bold short:mt-4 short:text-[26px] short:leading-[34px]">{title}</h1>}
          {subtitle && <p className="mt-2 text-sm text-neutral-600">{subtitle}</p>}
          {children}
        </div>
        <div className="relative hidden overflow-hidden rounded-[28px] lg:block">
          <Image src="/login-hero.png" alt="" fill priority sizes="600px" className="object-cover" />
          <div className="absolute top-8 left-8 rounded-2xl bg-white px-4 py-3 shadow-card">
            <p className="flex items-center gap-2 text-[13px] font-semibold">
              <LuFolder className="size-4 text-primary-500" /> Ruang keluarga
            </p>
            <p className="mt-1 text-xs text-neutral-600">{(home === "/login" ? SLOT_APLIKASI : SLOTS).length} slot arsip dalam 4 kategori</p>
          </div>
        </div>
      </div>
    </div>
  );
}
