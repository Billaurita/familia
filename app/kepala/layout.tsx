"use client";

import { LuFolder, LuHeart, LuHistory, LuHouse, LuLayoutGrid, LuUsers } from "react-icons/lu";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/controllers/AuthProvider";
import { RoleGate } from "@/controllers/RoleGate";
import { RuangProvider } from "@/controllers/RuangProvider";

const MENU = [
  { href: "/kepala", label: "Dashboard", icon: LuLayoutGrid },
  { href: "/kepala/arsip", label: "Arsip & Slot", icon: LuFolder },
  { href: "/kepala/riwayat", label: "Riwayat Arsip", icon: LuHistory },
  { href: "/kepala/resep", label: "Resep Keluarga", icon: LuHeart },
  { href: "/kepala/anggota", label: "Anggota & Akses", icon: LuUsers },
];

function Shell({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  return (
    <AppShell
      cfg={{
        home: "/kepala",
        menu: MENU,
        badge: { title: `Ruang ${profile!.id_ruang}`, subtitle: "Kepala Keluarga", icon: LuHouse, tone: "primary" },
        search: { href: "/kepala/arsip", placeholder: "Cari arsip, slot, id_arsip…" },
      }}
    >
      {children}
    </AppShell>
  );
}

export default function KepalaLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGate role="kepala">
      <RuangGate>{children}</RuangGate>
    </RoleGate>
  );
}

function RuangGate({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  return (
    <RuangProvider id_ruang={profile!.id_ruang!}>
      <Shell>{children}</Shell>
    </RuangProvider>
  );
}
