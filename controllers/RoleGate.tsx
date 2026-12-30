"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loading } from "@/components/Loading";
import type { RoleAplikasi } from "@/models/types";
import { keluar, periksaAksesBI } from "./authController";
import { beranda, useAuth } from "./AuthProvider";

/** Hanya role yang sesuai boleh masuk area ini; lainnya diarahkan ke login / berandanya sendiri. */
export function RoleGate({ role, children }: { role: RoleAplikasi; children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!user || !profile) router.replace("/login");
    else if (profile.status === "Nonaktif") keluar();
    else if (profile.role !== role || profile.status !== "Aktif") router.replace(beranda(profile));
  }, [loading, user, profile, role, router]);
  if (loading || !profile || profile.role !== role || profile.status !== "Aktif") return <Loading text="Memeriksa akses…" />;
  return children;
}

/** Gerbang /admin: akun BI (superrole) DAN izin BI (Google + daftar email). Selain itu ke /admin/masuk. */
export function GerbangBI({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [izin, setIzin] = useState<string | null>(null); // uid yang sudah lolos pemeriksaan
  useEffect(() => {
    if (loading) return;
    if (!user || profile?.role !== "superrole" || profile.status !== "Aktif") return router.replace("/admin/masuk");
    let batal = false;
    // bila ditolak atau gagal, /admin/masuk menampilkan alasannya
    periksaAksesBI(user)
      .catch(() => false)
      .then((ok) => {
        if (batal) return;
        if (ok) setIzin(user.uid);
        else router.replace("/admin/masuk");
      });
    return () => {
      batal = true;
    };
  }, [loading, user, profile, router]);
  if (!user || profile?.role !== "superrole" || izin !== user.uid) return <Loading text="Memeriksa akses…" />;
  return children;
}
