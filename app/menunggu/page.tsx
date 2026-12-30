"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LuHouse, LuLogOut, LuMailCheck, LuSend } from "react-icons/lu";
import { AuthLayout } from "@/components/AuthLayout";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { ErrorText, Input } from "@/components/Field";
import { Loading } from "@/components/Loading";
import { beranda, useAuth } from "@/controllers/AuthProvider";
import { emailTerverifikasi, keluar, kirimVerifikasi, pesanError } from "@/controllers/authController";
import { fmtWaktu } from "@/lib/format";
import type { Gabung } from "@/models/types";
import { kirimGabung, watchGabungSaya } from "@/models/userModel";

/** Layar anggota yang mendaftar sendiri dan belum disetujui Kepala Keluarga. */
export default function MenungguPage() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const [g, setG] = useState<Gabung | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [terverifikasi, setTerverifikasi] = useState<boolean | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user || !profile) router.replace("/login");
    else if (profile.status !== "Menunggu") router.replace(beranda(profile));
  }, [loading, user, profile, router]);
  useEffect(() => (profile ? watchGabungSaya(profile.uid, setG) : undefined), [profile]);

  const cek = useCallback(() => (user ? emailTerverifikasi(user).then(setTerverifikasi, (e) => setErr(pesanError(e))) : undefined), [user]);
  // diperiksa saat halaman dibuka dan setiap kali kembali dari tab email
  useEffect(() => {
    cek();
    window.addEventListener("focus", cek);
    return () => window.removeEventListener("focus", cek);
  }, [cek]);
  // permintaan pertama dikirim otomatis begitu email terverifikasi
  useEffect(() => {
    if (terverifikasi && g === null && profile?.status === "Menunggu" && profile.email_kepala) kirimGabung(profile, profile.email_kepala).catch((e) => setErr(pesanError(e)));
  }, [terverifikasi, g, profile]);

  if (loading || profile?.status !== "Menunggu" || (terverifikasi === null && !err)) return <Loading text="Memeriksa akses…" />;

  if (!terverifikasi && !g)
    return (
      <AuthLayout title="Verifikasi emailmu dulu" subtitle={`Buka tautan yang dikirim ke ${profile.email}. Setelah itu permintaan bergabungmu dikirim ke Kepala Keluarga.`}>
        <div className="mt-6 space-y-3">
          <ErrorText>{err}</ErrorText>
          {info && <p className="text-sm text-approved">{info}</p>}
          <Button
            className="w-full"
            onClick={async () => {
              setErr("");
              await cek();
              setInfo(user!.emailVerified ? "" : "Email belum terverifikasi. Cek juga folder Spam.");
            }}
          >
            <LuMailCheck className="size-4" /> Saya sudah verifikasi
          </Button>
          <Button
            variant="soft"
            className="w-full"
            onClick={() => {
              setErr("");
              kirimVerifikasi(user!).then(() => setInfo(`Email verifikasi dikirim ke ${profile.email}.`), (e) => setErr(pesanError(e)));
            }}
          >
            <LuSend className="size-4" /> Kirim ulang email
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => keluar().then(() => router.replace("/login"))}>
            <LuLogOut className="size-4" /> Keluar
          </Button>
        </div>
      </AuthLayout>
    );

  return (
    <AuthLayout>
      <h1 className="mt-8 text-[28px] leading-[38px] short:mt-4 font-bold">Halo, {profile.nama.split(" ")[0]}!</h1>
      {g?.status === "Ditolak" ? (
        <>
          <div className="mt-3">
            <Badge tone="danger">Permintaan ditolak</Badge>
          </div>
          <p className="mt-3 text-sm text-neutral-600">
            Permintaan ke <b>{g.email_kepala}</b> ditolak atau email tersebut salah. Kirim ulang ke email Kepala Keluarga yang benar.
          </p>
        </>
      ) : (
        <>
          <div className="mt-3">
            <Badge tone="pending">Menunggu persetujuan</Badge>
          </div>
          <p className="mt-3 text-sm text-neutral-600">
            Permintaan bergabung dikirim ke <b>{g?.email_kepala ?? "…"}</b>
            {g && ` pada ${fmtWaktu(g.dikirim)} WIB`}. Halaman ini otomatis terbuka begitu Kepala Keluarga menyetujui.
          </p>
        </>
      )}
      <form
        className="mt-6 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr("");
          if (email.trim().toLowerCase() === profile.email.toLowerCase()) return setErr("Gunakan email Kepala Keluarga, bukan email kamu.");
          try {
            await kirimGabung(profile, email);
            setEmail("");
          } catch (e) {
            setErr(pesanError(e));
          }
        }}
      >
        <Input label="Ganti email Kepala Keluarga" name="email_kepala" type="email" icon={LuHouse} required value={email} onChange={(e) => setEmail(e.target.value)} />
        <ErrorText>{err}</ErrorText>
        <Button type="submit" variant="soft" className="w-full">
          <LuSend className="size-4" /> Kirim ulang permintaan
        </Button>
      </form>
      <Button variant="ghost" className="mt-3 w-full" onClick={() => keluar().then(() => router.replace("/login"))}>
        <LuLogOut className="size-4" /> Keluar
      </Button>
    </AuthLayout>
  );
}
