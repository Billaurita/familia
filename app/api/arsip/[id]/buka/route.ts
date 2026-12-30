import { izinBuka } from "@/controllers/berkasController";
import { galat } from "@/lib/responsPdf";
import { catatAuditServer, lolosLajuUnduh, sumberUnduh } from "@/models/berkasServer";

/** Mencatat "Membuka" untuk arsip tanpa berkas. Ditulis server supaya Anggota tidak bisa memalsukan riwayat. */
export async function POST(req: Request, { params }: RouteContext<"/api/arsip/[id]/buka">) {
  try {
    const izin = await izinBuka(req.headers.get("authorization"), (await params).id, sumberUnduh);
    if (!izin.ok) return galat(izin.pesan, izin.status);
    const { user, label } = izin;
    if (!(await lolosLajuUnduh(user.uid))) return galat("Terlalu banyak permintaan.", 429);
    await catatAuditServer({ waktu: new Date().toISOString(), uid: user.uid, nama: user.nama, id_ruang: user.id_ruang, tipe: "akses", aktivitas: "Membuka", objek: label, hasil: "Tercatat" });
    return new Response(null, { status: 204 });
  } catch (e) {
    console.error("buka arsip:", (e as { code?: string }).code ?? (e as Error).name);
    return galat("Pembukaan gagal dicatat.", 500);
  }
}
