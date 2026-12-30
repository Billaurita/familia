"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { LuArrowRight, LuHouse, LuLock, LuMail, LuUsers } from "react-icons/lu";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/Button";
import { ErrorText, Input } from "@/components/Field";
import { RoleTabs, type RoleTab } from "@/components/RoleTabs";
import { beranda, useAuth } from "@/controllers/AuthProvider";
import { masuk, masukGoogle, pesanError } from "@/controllers/authController";
import type { RoleAplikasi, UserDoc } from "@/models/types";

const TABS: RoleTab<RoleAplikasi>[] = [
  { role: "kepala", label: "Kepala Keluarga", icon: LuHouse },
  { role: "anggota", label: "Anggota", icon: LuUsers },
];

export default function LoginPage() {
  const router = useRouter();
  const { profile, loading } = useAuth();
  const [role, setRole] = useState<RoleAplikasi>("kepala");
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [ingat, setIngat] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // sesi BI yang masih terbuka tidak dianggap masuk ke aplikasi
    if (!loading && !busy && profile && profile.role !== "superrole") router.replace(beranda(profile));
  }, [loading, busy, profile, router]);

  async function run(f: () => Promise<UserDoc>) {
    setErr("");
    setBusy(true);
    try {
      const u = await f();
      router.replace(beranda(u));
    } catch (e) {
      setErr(pesanError(e));
      setEmail("");
      setSandi("");
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Selamat datang kembali!" subtitle="Buka arsip keluarga dari mana saja.">
      <RoleTabs tabs={TABS} value={role} onChange={(r) => { setRole(r); setErr(""); }} label="Masuk sebagai" />

      <form
        className="mt-5 space-y-5 short:mt-4 short:space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => masuk(email, sandi, role, ingat));
        }}
      >
        <Input label="Email" name="email" type="email" icon={LuMail} placeholder="nama@email.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Kata sandi" name="sandi" type="password" icon={LuLock} placeholder="••••••••" autoComplete="current-password" required value={sandi} onChange={(e) => setSandi(e.target.value)} />
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-neutral-600">
            <input type="checkbox" checked={ingat} onChange={(e) => setIngat(e.target.checked)} className="size-4 accent-primary-500" />
            Ingat saya
          </label>
          <Link href="/lupa-sandi" className="text-[13px] font-semibold text-primary-600 hover:underline">
            Lupa kata sandi?
          </Link>
        </div>
        <ErrorText>{err}</ErrorText>
        <Button type="submit" className="h-12 w-full short:h-11" disabled={busy}>
          {busy ? "Memproses…" : "Masuk"} <LuArrowRight className="size-4" />
        </Button>
      </form>

      <div className="my-5 short:my-3 flex items-center gap-4 text-xs text-neutral-400">
        <span className="h-px flex-1 bg-neutral-200" /> atau <span className="h-px flex-1 bg-neutral-200" />
      </div>
      <Button variant="outline" className="h-12 w-full short:h-11 text-primary-600" disabled={busy} onClick={() => run(() => masukGoogle(role))}>
        <FcGoogle className="size-5" /> Lanjutkan dengan Google
      </Button>
      <p className="mt-5 short:mt-3 text-center text-xs text-neutral-600">
        Belum punya akun?{" "}
        <Link href="/daftar" className="font-semibold text-primary-600 hover:underline">
          Daftar sebagai Kepala Keluarga atau Anggota
        </Link>
      </p>
    </AuthLayout>
  );
}
