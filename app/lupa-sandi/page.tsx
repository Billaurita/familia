"use client";

import { useState } from "react";
import { LuArrowLeft, LuMail, LuMailCheck, LuSend } from "react-icons/lu";
import { AuthLayout } from "@/components/AuthLayout";
import { Button } from "@/components/Button";
import { ErrorText, Input } from "@/components/Field";
import { kirimResetSandi, pesanError } from "@/controllers/authController";

export default function LupaSandiPage() {
  const [email, setEmail] = useState("");
  const [terkirim, setTerkirim] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <AuthLayout
      title={terkirim ? undefined : "Lupa kata sandi?"}
      subtitle={terkirim ? undefined : "Masukkan email akunmu. Kami kirim tautan untuk membuat kata sandi baru."}
    >
      {terkirim ? (
        <div className="mt-8 short:mt-4">
          <span className="grid size-14 place-items-center rounded-2xl bg-approved-bg text-approved">
            <LuMailCheck className="size-7" />
          </span>
          <h1 className="mt-5 text-[32px] leading-[42px] short:mt-3 short:text-[26px] short:leading-[34px] font-bold">Cek email kamu</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Jika <b>{email}</b> terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Periksa juga folder Spam/Promosi. Tautan berlaku sekitar 1 jam.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/login">Kembali ke halaman masuk</Button>
            <Button variant="soft" onClick={() => setTerkirim(false)}>
              Kirim ulang
            </Button>
          </div>
        </div>
      ) : (
        <>
          <form
            className="mt-6 space-y-5 short:mt-4 short:space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setErr("");
              setBusy(true);
              try {
                await kirimResetSandi(email);
                setTerkirim(true);
              } catch (e) {
                setErr(pesanError(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Input label="Email" name="email" type="email" icon={LuMail} placeholder="nama@email.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <ErrorText>{err}</ErrorText>
            <Button type="submit" className="h-12 w-full short:h-11" disabled={busy}>
              <LuSend className="size-4" /> {busy ? "Mengirim…" : "Kirim tautan reset"}
            </Button>
          </form>
          <Button href="/login" variant="ghost" className="mt-4">
            <LuArrowLeft className="size-4" /> Kembali ke halaman masuk
          </Button>
        </>
      )}
    </AuthLayout>
  );
}
