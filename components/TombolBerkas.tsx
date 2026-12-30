"use client";

import { useState } from "react";
import { LuDownload, LuEye } from "react-icons/lu";
import { useAuth } from "@/controllers/AuthProvider";
import { pesanError } from "@/controllers/authController";
import { ambilAsli, ambilSalinan } from "@/models/berkasModel";
import { Button } from "./Button";
import { ErrorText } from "./Field";

function useProses(kerja: () => Promise<void>) {
  const [sibuk, setSibuk] = useState(false);
  const [err, setErr] = useState("");
  const jalan = async () => {
    setSibuk(true);
    setErr("");
    try {
      await kerja();
    } catch (e) {
      setErr(pesanError(e));
    } finally {
      setSibuk(false);
    }
  };
  return { sibuk, err, jalan };
}

export function TombolBukaAsli({ id, id_ruang }: { id: string; id_ruang: string }) {
  const { sibuk, err, jalan } = useProses(async () => {
    const tab = window.open("", "_blank"); // dibuka sebelum await supaya tidak diblokir browser
    try {
      const url = URL.createObjectURL(await ambilAsli(id, id_ruang));
      if (!tab) throw new Error("Tab baru diblokir browser. Izinkan pop-up untuk situs ini.");
      tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      throw e;
    }
  });
  return (
    <>
      <Button variant="soft" className="h-9" disabled={sibuk} onClick={jalan}>
        <LuEye className="size-4" /> {sibuk ? "Membuka…" : "Buka berkas"}
      </Button>
      <ErrorText>{err}</ErrorText>
    </>
  );
}

export function TombolUnduh({ id, variant, jenis }: { id: string; variant?: "primary" | "soft"; jenis?: "berkas" | "resep" }) {
  const { user } = useAuth();
  const { sibuk, err, jalan } = useProses(async () => {
    const { blob, nama } = await ambilSalinan(user!, id, false, jenis);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nama;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  });
  return (
    <>
      <Button variant={variant} className="w-full" disabled={sibuk} onClick={jalan}>
        <LuDownload className="size-4" /> {sibuk ? "Menyiapkan…" : "Unduh (ber-watermark)"}
      </Button>
      <ErrorText>{err}</ErrorText>
    </>
  );
}
