import { izinResep, namaUnduhan, rakitBerkas } from "@/controllers/berkasController";
import { susunPdfResep } from "@/controllers/resepPdf";
import { beriWatermark } from "@/controllers/watermark";
import { galat, kirimPdf } from "@/lib/responsPdf";
import { bagianServer, catatAuditServer, lolosLajuUnduh, sumberUnduh } from "@/models/berkasServer";

/** Resep sebagai PDF ber-watermark; batas laju dan auditnya sama dengan unduhan berkas. */
export async function GET(req: Request, { params }: RouteContext<"/api/resep/[id]/unduh">) {
  try {
    const { id } = await params;
    const izin = await izinResep(req.headers.get("authorization"), id, sumberUnduh);
    if (!izin.ok) return galat(izin.pesan, izin.status);
    const { user, resep, foto } = izin;
    if (!(await lolosLajuUnduh(user.uid))) return galat("Terlalu banyak unduhan. Batasnya 20 per menit, coba lagi sebentar lagi.", 429);

    const waktu = new Date().toISOString();
    const asli = await susunPdfResep(resep, foto && { bytes: rakitBerkas(foto, await bagianServer(foto.id_berkas)), mime: foto.mime });
    const pdf = await beriWatermark(asli, "application/pdf", { nama: user.nama, email: user.email, id_ruang: resep.id_ruang, waktu });
    await catatAuditServer({ waktu, uid: user.uid, nama: user.nama, id_ruang: resep.id_ruang, tipe: "akses", aktivitas: "Mengunduh", objek: `Resep ${resep.nama}`, hasil: "Tercatat" });
    return kirimPdf(pdf, namaUnduhan(`Resep ${resep.nama}.pdf`));
  } catch (e) {
    console.error("unduh resep:", (e as { code?: string }).code ?? (e as Error).name);
    return galat("Resep gagal disiapkan. Coba lagi sebentar lagi.", 500);
  }
}
