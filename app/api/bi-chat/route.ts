import { bacaRiwayat, jawabAI, lolosLaju, MAKS_PESAN } from "@/controllers/aiBI";
import { bacaKonteks, jawabBI, type JawabanBI } from "@/controllers/chatBI";
import { bacaFilter, queryFilter } from "@/controllers/filterBI";
import { PROMPT_BI, susunKonteks } from "@/controllers/konteksBI";
import { PESAN_DITOLAK } from "@/lib/aksesBI";
import { periksaAkses, sumberBI } from "@/models/biServer";

const galat = (pesan: string, status: number) => Response.json({ pesan }, { status });

export async function POST(req: Request) {
  try {
    const uid = await periksaAkses(req);
    if (!uid) return galat(PESAN_DITOLAK, 403);
    if (!lolosLaju(uid)) return galat("Terlalu banyak pertanyaan. Batasnya 20 per menit, coba lagi sebentar lagi.", 429);

    const b = await req.json().catch(() => null);
    const q = typeof b?.pertanyaan === "string" ? b.pertanyaan.trim() : "";
    if (!q) return galat("Pertanyaan kosong.", 400);
    if (q.length > MAKS_PESAN) return galat(`Pertanyaan terlalu panjang (maksimal ${MAKS_PESAN} karakter).`, 400);

    const src = await sumberBI();
    if (!src) return galat("Data stats belum di-seed. Jalankan pnpm seed.", 503);

    // Aturan lokal selalu dihitung: menentukan filter pertanyaan lanjutan dan tautan kartu, sekaligus jawaban cadangan.
    const lokal = jawabBI(q, src, bacaKonteks(b.konteks), bacaFilter(new URLSearchParams(typeof b.filter === "string" ? b.filter : "")));
    const ai = await jawabAI(`${PROMPT_BI}\n\nDATA:\n${susunKonteks(lokal.f, src)}`, [...bacaRiwayat(b.riwayat), { dari: "user", teks: q }]);
    if (!ai) return Response.json({ ...lokal, oleh: "Aturan lokal" });
    const tidakTersedia = /^maaf, datanya tidak tersedia/i.test(ai.teks);
    const jawaban: JawabanBI = {
      teks: ai.teks,
      konteks: lokal.konteks,
      f: lokal.f,
      tidakTersedia,
      tautan: tidakTersedia ? undefined : (lokal.tautan ?? { href: `/admin${queryFilter(lokal.f)}`, label: "Buka Ringkasan Sistem" }),
    };
    return Response.json({ ...jawaban, oleh: ai.oleh });
  } catch (e) {
    console.error("bi-chat:", (e as { code?: string }).code ?? (e as Error).name);
    return galat("Asisten sedang bermasalah. Coba lagi sebentar lagi.", 500);
  }
}
