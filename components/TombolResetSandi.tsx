"use client";

import { LuKeyRound } from "react-icons/lu";
import { kirimResetSandi, pesanError } from "@/controllers/authController";

/** Ikon kunci di tabel pengguna: kirim email reset kata sandi, lalu laporkan hasilnya lewat onPesan. */
export function TombolResetSandi({ email, nama, onPesan }: { email: string; nama: string; onPesan: (pesan: string) => void }) {
  return (
    <button
      title="Kirim email reset kata sandi"
      aria-label={`Kirim email reset kata sandi ke ${nama}`}
      className="grid size-9 place-items-center rounded-xl border border-neutral-200 hover:bg-neutral-50"
      onClick={async () => {
        try {
          await kirimResetSandi(email);
          onPesan(`Email reset kata sandi dikirim ke ${email}.`);
        } catch (e) {
          onPesan(pesanError(e));
        }
      }}
    >
      <LuKeyRound className="size-4" />
    </button>
  );
}
