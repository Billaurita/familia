"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuBell, LuKeyRound, LuSearch } from "react-icons/lu";
import { useAuth } from "@/controllers/AuthProvider";
import { kirimResetSandi } from "@/controllers/authController";
import { Avatar } from "./Avatar";
import { useShell } from "./AppShell";

const ROLE = { kepala: "Kepala Keluarga", superrole: "Superrole", anggota: "Anggota" };

function UserMenu() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  if (!profile) return null;
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-3 rounded-xl p-1 text-left hover:bg-white" aria-expanded={open}>
        <Avatar nama={profile.nama} />
        <span className="hidden sm:block">
          <span className="block text-[13px] font-semibold">{profile.nama}</span>
          <span className="block text-xs text-neutral-600">
            {ROLE[profile.role]}
            {profile.id_ruang ? ` (${profile.id_ruang})` : ""}
          </span>
        </span>
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-2xl bg-white p-3 shadow-card ring-1 ring-neutral-100">
          <p className="px-2 text-xs text-neutral-600">{profile.email}</p>
          {/* Superrole hanya masuk lewat Google, jadi tidak ditawari kata sandi */}
          {profile.role !== "superrole" && <button
            onClick={async () => {
              setMsg("Mengirim…");
              try {
                await kirimResetSandi(profile.email);
                setMsg(`Tautan ubah kata sandi dikirim ke ${profile.email}.`);
              } catch (e) {
                setMsg((e as Error).message);
              }
            }}
            className="mt-2 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm hover:bg-neutral-50"
          >
            <LuKeyRound className="size-4" /> Ubah kata sandi lewat email
          </button>}
          {msg && <p className="px-2 pt-1 text-xs text-primary-700">{msg}</p>}
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: React.ReactNode; subtitle?: React.ReactNode }) {
  const cfg = useShell();
  const router = useRouter();
  return (
    <div className="mb-6 flex flex-col gap-4 lg:mb-8 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl leading-tight font-bold sm:text-[32px] sm:leading-[42px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-600">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        {cfg.search && (
          <form
            className="relative flex-1 lg:w-60 lg:flex-none"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get("q");
              router.push(`${cfg.search!.href}?q=${encodeURIComponent(String(q ?? ""))}`);
            }}
          >
            <LuSearch className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-neutral-400" />
            <input name="q" aria-label="Cari" placeholder={cfg.search.placeholder} className="h-11 w-full rounded-xl border border-neutral-200 bg-white pr-3 pl-11 text-sm outline-none focus:border-primary-500" />
          </form>
        )}
        {cfg.bell && (
          <Link href={cfg.bell.href} aria-label="Notifikasi" className="relative grid size-11 shrink-0 place-items-center rounded-xl border border-neutral-200 bg-white">
            <LuBell className="size-5" />
            {cfg.bell.dot && <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-accent-red" />}
          </Link>
        )}
        <UserMenu />
      </div>
    </div>
  );
}
