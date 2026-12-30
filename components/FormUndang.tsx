"use client";

import { useState } from "react";
import { LuMail, LuPlus, LuUser } from "react-icons/lu";
import { useAuth } from "@/controllers/AuthProvider";
import { pesanError } from "@/controllers/authController";
import { undangPengguna } from "@/models/userModel";
import { Button } from "./Button";
import { ErrorText, Input } from "./Field";
import { Notice } from "./Notice";

export function FormUndang({ onDone, id_ruang }: { onDone: () => void; id_ruang: string }) {
  const { profile } = useAuth();
  const [f, setF] = useState({ nama: "", email: "", keterangan: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr("");
        try {
          await undangPengguna(profile!, { ...f, id_ruang });
          onDone();
        } catch (e) {
          setErr(pesanError(e));
          setBusy(false);
        }
      }}
    >
      <Input label="Nama" name="nama" icon={LuUser} required maxLength={100} value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} />
      <Input label="Email" name="email" type="email" icon={LuMail} required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <Input label="Keterangan (opsional)" name="ket" placeholder="mis. Anak, merantau di Jakarta" value={f.keterangan} onChange={(e) => setF({ ...f, keterangan: e.target.value })} />
      <Notice>Akun dibuat dengan kata sandi acak, lalu email &quot;atur kata sandi&quot; dikirim otomatis ke alamat di atas.</Notice>
      <ErrorText>{err}</ErrorText>
      <Button type="submit" className="w-full" disabled={busy}>
        <LuPlus className="size-4" /> {busy ? "Mengundang…" : "Undang & kirim email"}
      </Button>
    </form>
  );
}
