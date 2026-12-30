"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LuArrowRight, LuHouse, LuLock, LuMail, LuUser, LuUsers } from "react-icons/lu";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/Button";
import { ErrorText, Input } from "@/components/Field";
import { Notice } from "@/components/Notice";
import { RoleTabs, type RoleTab } from "@/components/RoleTabs";
import { beranda, useAuth } from "@/controllers/AuthProvider";
import { daftar, pesanError, type DataDaftar } from "@/controllers/authController";

const TABS: RoleTab<DataDaftar["role"]>[] = [
  { role: "kepala", label: "Kepala Keluarga", icon: LuHouse },
  { role: "anggota", label: "Anggota", icon: LuUsers },
];

export default function DaftarPage() {
  const router = useRouter();
  const { profile, loading } = useAuth();
  const [f, setF] = useState<DataDaftar>({ role: "kepala", nama: "", email: "", sandi: "", email_kepala: "", keterangan: "" });
  const [ulang, setUlang] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof DataDaftar) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (!loading && profile && !busy) router.replace(beranda(profile));
  }, [loading, profile, busy, router]);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (f.sandi !== ulang) return setErr("Konfirmasi kata sandi tidak sama.");
    setErr("");
    setBusy(true);
    try {
      router.replace(beranda(await daftar(f)));
    } catch (e) {
      setErr(pesanError(e));
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Buat akun Familia" subtitle="Kepala Keluarga membuat ruang arsip. Anggota bergabung dengan memasukkan email Kepala Keluarganya.">
      <RoleTabs tabs={TABS} value={f.role} onChange={(role) => setF({ ...f, role })} label="Daftar sebagai" />

      <form className="mt-5 space-y-4 short:mt-4 short:space-y-3" onSubmit={kirim}>
        <Input label="Nama lengkap" name="nama" icon={LuUser} required maxLength={100} autoComplete="name" value={f.nama} onChange={set("nama")} />
        <Input label="Email" name="email" type="email" icon={LuMail} placeholder="nama@email.com" required autoComplete="email" value={f.email} onChange={set("email")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Kata sandi" name="sandi" type="password" icon={LuLock} minLength={6} required autoComplete="new-password" value={f.sandi} onChange={set("sandi")} />
          <Input label="Ulangi kata sandi" name="ulang" type="password" icon={LuLock} minLength={6} required autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} />
        </div>
        {f.role === "anggota" && (
          <>
            <Input label="Email Kepala Keluarga" name="email_kepala" type="email" icon={LuHouse} placeholder="email ayah / ibu" required value={f.email_kepala} onChange={set("email_kepala")} />
            <Input label="Keterangan (opsional)" name="keterangan" maxLength={200} placeholder="mis. Anak, merantau di Jakarta" value={f.keterangan} onChange={set("keterangan")} />
            <Notice>Setelah daftar, buka tautan verifikasi di emailmu. Permintaan bergabung lalu dikirim ke Kepala Keluarga, dan arsip bisa kamu buka setelah disetujui.</Notice>
          </>
        )}
        <ErrorText>{err}</ErrorText>
        <Button type="submit" className="h-12 w-full short:h-11" disabled={busy}>
          {busy ? "Memproses…" : "Daftar"} <LuArrowRight className="size-4" />
        </Button>
      </form>
      <p className="mt-5 short:mt-3 text-center text-xs text-neutral-600">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-primary-600 hover:underline">
          Masuk
        </Link>
      </p>
    </AuthLayout>
  );
}
