"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import type { IconType } from "react-icons";
import { LuLogOut, LuMenu, LuX } from "react-icons/lu";
import { keluar } from "@/controllers/authController";
import { Logo } from "./Logo";
import { Mascot } from "./Mascot";

interface NavItem {
  href: string;
  label: string;
  icon: IconType;
}
interface ShellConfig {
  home: string;
  menu: NavItem[];
  badge: { title: string; subtitle: string; icon: IconType; tone: "primary" | "green" | "orange" };
  promo?: { title: string; text: string; tone: "primary" | "navy" | "orange"; href?: string };
  search?: { href: string; placeholder: string };
  bell?: { href: string; dot?: boolean };
  /** halaman masuk setelah keluar; bawaan /login */
  masuk?: string;
}

const ShellCtx = createContext<ShellConfig | null>(null);
export const useShell = () => useContext(ShellCtx)!;

const BADGE = { primary: "bg-primary-50 text-primary-700", green: "bg-approved-bg text-approved", orange: "bg-revision-bg text-revision" };
const PROMO = { primary: "bg-primary-500", navy: "bg-primary-900", orange: "bg-accent-orange" };

function Sidebar({ cfg, onNavigate }: { cfg: ShellConfig; onNavigate?: () => void }) {
  const path = usePathname();
  const router = useRouter();
  const B = cfg.badge;
  return (
    <div className="flex h-full flex-col bg-white px-3 py-6">
      <div className="px-2">
        <Logo href={cfg.home} />
      </div>
      <div className={`mt-6 flex items-center gap-3 rounded-2xl px-3 py-3 ${BADGE[B.tone]}`}>
        <B.icon className="size-5 shrink-0" />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold">{B.title}</p>
          <p className="truncate text-xs text-neutral-600">{B.subtitle}</p>
        </div>
      </div>
      <p className="mt-6 mb-2 px-3 text-[11px] tracking-wide text-neutral-600">MENU</p>
      <nav className="space-y-1">
        {cfg.menu.map((m) => {
          const [href, home] = [m.href.split("?")[0], cfg.home.split("?")[0]]; // href boleh membawa query string (filter BI)
          const active = path === href || (href !== home && path.startsWith(href + "/"));
          return (
            <Link
              key={m.href}
              href={m.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active ? "bg-primary-500 text-white" : "text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              <m.icon className="size-5" />
              {m.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex-1" />
      {cfg.promo && (
        <Link href={cfg.promo.href ?? "#"} onClick={onNavigate} className={`mt-6 block rounded-[20px] p-4 text-white ${PROMO[cfg.promo.tone]}`}>
          <Mascot size={64} />
          <p className="mt-2 text-sm font-semibold">{cfg.promo.title}</p>
          <p className="mt-1 text-xs opacity-90">{cfg.promo.text}</p>
        </Link>
      )}
      <button
        type="button"
        onClick={async () => {
          await keluar();
          router.replace(cfg.masuk ?? "/login");
        }}
        className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-50"
      >
        <LuLogOut className="size-5" />
        Keluar
      </button>
    </div>
  );
}

export function AppShell({ cfg, children }: { cfg: ShellConfig; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [pathTerakhir, setPathTerakhir] = useState(path);
  if (path !== pathTerakhir) {
    setPathTerakhir(path);
    setOpen(false);
  }

  return (
    <ShellCtx.Provider value={cfg}>
      <div className="min-h-screen lg:pl-64">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto border-r border-neutral-100 lg:block">
          <Sidebar cfg={cfg} />
        </aside>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <button aria-label="Tutup menu" className="absolute inset-0 bg-primary-900/30" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto shadow-2xl">
              <button onClick={() => setOpen(false)} aria-label="Tutup menu" className="absolute top-6 right-3 z-10 grid size-9 place-items-center rounded-xl bg-neutral-100">
                <LuX className="size-5" />
              </button>
              <Sidebar cfg={cfg} onNavigate={() => setOpen(false)} />
            </aside>
          </div>
        )}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-neutral-100 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Buka menu" className="grid size-10 place-items-center rounded-xl border border-neutral-200">
            <LuMenu className="size-5" />
          </button>
          <Logo href={cfg.home} />
        </header>
        <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </ShellCtx.Provider>
  );
}
