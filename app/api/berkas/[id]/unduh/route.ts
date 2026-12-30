import { izinUnduh, namaUnduhan, rakitBerkas } from "@/controllers/berkasController";
import { beriWatermark } from "@/controllers/watermark";
import { galat, kirimPdf } from "@/lib/responsPdf";
import { bagianServer, catatAuditServer, lolosLajuUnduh, sumberUnduh } from "@/models/berkasServer";

/** Satu-satunya jalan Anggota mendapat isi berkas: selalu PDF ber-watermark, berkas asli tidak pernah dikirim. */
export async function GET(req: Request, { params }: RouteContext<"/api/berkas/[id]/unduh">) {
  try {
    const { id } = await params;
    const izin = await izinUnduh(req.headers.get("authorization"), id, sumberUnduh);
    if (!izin.ok) return galat(izin.pesan, izin.status);
    const { user, berkas, label } = izin;
    if (!(await lolosLajuUnduh(user.uid))) return galat("Terlalu banyak unduhan. Batasnya 20 per menit, coba lagi sebentar lagi.", 429);

    const waktu = new Date().toISOString();
    const pdf = await beriWatermark(rakitBerkas(berkas, await bagianServer(id)), berkas.mime, { nama: user.nama, email: user.email, id_ruang: berkas.id_ruang, waktu });
    // dicatat sebelum dikirim: tanpa catatan audit, berkas tidak keluar
    const aktivitas = new URL(req.url).searchParams.get("pratinjau") === "1" ? "Membuka" : "Mengunduh";
    await catatAuditServer({ waktu, uid: user.uid, nama: user.nama, id_ruang: berkas.id_ruang, tipe: "akses", aktivitas, objek: label, hasil: "Tercatat", id_berkas: id });

    return kirimPdf(pdf, namaUnduhan(berkas.nama));
  } catch (e) {
    console.error("unduh berkas:", (e as { code?: string }).code ?? (e as Error).name);
    return galat("Berkas gagal disiapkan. Coba lagi sebentar lagi.", 500);
  }
}
