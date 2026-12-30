"use client";

import { LuFileText, LuHeart, LuHouse, LuSend, LuSiren, LuUsers } from "react-icons/lu";
import { AppShell } from "@/components/AppShell";
import { kategoriDiizinkan } from "@/controllers/anggotaController";
import { useAuth } from "@/controllers/AuthProvider";
import { RoleGate } from "@/controllers/RoleGate";
import { RuangProvider } from "@/controllers/RuangProvider";
import { AKSES_ANGGOTA } from "@/models/userModel";

const MENU = [
  { href: "/anggota", label: "Beranda", icon: LuHouse },
  { href: "/anggota/dokumen", label: "Dokumen Keluarga", icon: LuFileText },
  { href: "/anggota/darurat", label: "Keperluan Darurat", icon: LuSiren },
  { href: "/anggota/resep", label: "Resep Keluarga", icon: LuHeart },
  { href: "/anggota/permintaan", label: "Permintaan Saya", icon: LuSend },
];

function Shell({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  return (
    <RuangProvider id_ruang={profile!.id_ruang!} kategori={kategoriDiizinkan(profile!.akses ?? AKSES_ANGGOTA)}>
      <AppShell
        cfg={{
          home: "/anggota",
          menu: MENU,
          badge: { title: `Ruang ${profile!.id_ruang}`, subtitle: "Anggota, hanya melihat", icon: LuUsers, tone: "orange" },
          promo: { title: "Dokumen belum ada?", text: "Kirim permintaan ke Kepala Keluarga dari sini.", tone: "orange", href: "/anggota/permintaan" },
          search: { href: "/anggota/dokumen", placeholder: "Cari KK, akta, dokumen…" },
          bell: { href: "/anggota/permintaan" },
        }}
      >
        {children}
      </AppShell>
    </RuangProvider>
  );
}

export default function AnggotaLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGate role="anggota">
      <Shell>{children}</Shell>
    </RoleGate>
  );
}
