"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LuBookOpen, LuBot, LuChartBar, LuChartLine, LuFolder, LuShieldCheck } from "react-icons/lu";
import { AppShell } from "@/components/AppShell";
import { Loading } from "@/components/Loading";
import { bacaFilter, queryFilter } from "@/controllers/filterBI";
import { GerbangBI } from "@/controllers/RoleGate";

const MENU = [
  { href: "/admin", label: "Ringkasan Sistem", icon: LuChartBar },
  { href: "/admin/analitik", label: "Analitik & Model", icon: LuChartLine },
  { href: "/admin/cerita", label: "Data Storytelling", icon: LuBookOpen },
  { href: "/admin/asisten", label: "Chatbot BI", icon: LuBot },
  { href: "/admin/arsip", label: "Daftar Arsip (data simulasi)", icon: LuFolder },
];

function AdminShell({ children }: { children: React.ReactNode }) {
  // filter BI aktif ikut terbawa di setiap tautan menu, jadi tetap ada saat berpindah halaman
  const qs = queryFilter(bacaFilter(useSearchParams()));
  return (
    <AppShell
      cfg={{
        home: `/admin${qs}`,
        menu: MENU.map((m) => ({ ...m, href: m.href + qs })),
        badge: { title: "Superrole", subtitle: "Dashboard BI kuliah", icon: LuShieldCheck, tone: "green" },
        promo: { title: "Data simulasi", text: "Tidak terhubung ke aplikasi keluarga.", tone: "navy" },
        masuk: "/admin/masuk",
      }}
    >
      {children}
    </AppShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <GerbangBI>
      <Suspense fallback={<Loading />}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </GerbangBI>
  );
}
