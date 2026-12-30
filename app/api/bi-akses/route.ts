import { connection } from "next/server";
import { PESAN_DITOLAK } from "@/lib/aksesBI";
import { periksaAkses } from "@/models/biServer";

/** 204 bila akun ini boleh membuka dashboard BI. Daftar emailnya hanya ada di server. */
export async function GET(req: Request) {
  await connection(); // jawabannya bergantung token, jangan dihitung saat build
  try {
    return (await periksaAkses(req)) ? new Response(null, { status: 204 }) : Response.json({ pesan: PESAN_DITOLAK }, { status: 403 });
  } catch (e) {
    console.error("bi-akses:", (e as { code?: string }).code ?? (e as Error).name);
    return Response.json({ pesan: "Izin belum bisa diperiksa." }, { status: 500 });
  }
}
