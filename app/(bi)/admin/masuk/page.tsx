"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import { keluar, masukBI, periksaAksesBI, pesanError } from "@/controllers/authController";
import { useAuth } from "@/controllers/AuthProvider";
import { PESAN_DITOLAK } from "@/lib/aksesBI";

/** Pintu masuk dashboard BI, di luar app/admin supaya tidak ikut terkunci GerbangBI. */
export default function MasukBIPage() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading || busy || !user || profile?.role !== "superrole") return;
    periksaAksesBI(user).then(
      (ok) => {
        if (ok) return router.replace("/admin");
        setErr(PESAN_DITOLAK);
        keluar();
      },
      (e) => setErr(pesanError(e)),
    );
  }, [loading, busy, user, profile, router]);

  return (
    <AuthLayout title="Dashboard BI" subtitle="Dashboard kuliah dengan data simulasi, terpisah dari aplikasi keluarga." home="/admin/masuk">
      <p className="mt-6 text-sm text-neutral-600">Hanya untuk akun Google yang diizinkan.</p>
      <div className="mt-4 space-y-3">
        <ErrorText>{err}</ErrorText>
        <Button
          variant="outline"
          className="h-12 w-full text-primary-600"
          disabled={busy}
          onClick={async () => {
            setErr("");
            setBusy(true);
            try {
              await masukBI();
              router.replace("/admin");
            } catch (e) {
              setErr(pesanError(e));
              setBusy(false);
            }
          }}
        >
          <FcGoogle className="size-5" /> {busy ? "Memproses…" : "Lanjutkan dengan Google"}
        </Button>
      </div>
    </AuthLayout>
  );
}
