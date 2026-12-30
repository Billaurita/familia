"use client";

import { useEffect } from "react";
import { LuX } from "react-icons/lu";

export function Drawer({ open, onClose, title, subtitle, children }: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Tutup" className="absolute inset-0 bg-primary-900/30" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-[540px] flex-col overflow-y-auto rounded-l-[28px] bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-neutral-600">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Tutup" className="grid size-9 place-items-center rounded-xl bg-neutral-100 hover:bg-neutral-200">
            <LuX className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
