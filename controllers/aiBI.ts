// Penjawab AI Chatbot BI (server): Gemini -> OpenRouter -> null (pemanggil memakai jawabBI). Kunci dibaca dari env server
// dan tidak pernah dicatat; log hanya berisi nama penyedia dan status.
import { rapi } from "../lib/format.ts";
import { saringLaju } from "./laju.ts";

export type Penjawab = "Gemini" | "OpenRouter" | "Aturan lokal";
interface Giliran {
  dari: "user" | "bot";
  teks: string;
}
export const MAKS_PESAN = 500;
export const MAKS_GILIRAN = 6;

// Alias "latest" supaya tidak mati saat versi lama dipensiunkan (gemini-2.0-flash dan 2.5 sudah 404).
// Lite lebih dulu: sekitar 3 detik, sedangkan flash di paket gratis sering 503.
const MODEL_GEMINI = ["gemini-flash-lite-latest", "gemini-flash-latest"];
const BATAS_MS = 15_000; // biasanya 1-3 detik, tetapi 10-13 detik saat server Gemini sibuk

type Env = Record<string, string | undefined>;

async function kirim(ambil: typeof fetch, nama: string, url: string, headers: Record<string, string>, body: object) {
  try {
    const r = await ambil(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(BATAS_MS) });
    if (r.ok) return await r.json();
    console.warn(`bi-chat: ${nama} gagal, status ${r.status}`);
  } catch (e) {
    console.warn(`bi-chat: ${nama} gagal, ${(e as Error).name}`);
  }
  return null;
}

export async function jawabAI(sistem: string, giliran: Giliran[], env: Env = process.env, ambil: typeof fetch = fetch): Promise<{ teks: string; oleh: Penjawab } | null> {
  if (env.GEMINI_API_KEY)
    for (const model of MODEL_GEMINI) {
      const j = await kirim(ambil, model, `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": env.GEMINI_API_KEY }, {
        systemInstruction: { parts: [{ text: sistem }] },
        contents: giliran.map((g) => ({ role: g.dari === "user" ? "user" : "model", parts: [{ text: g.teks }] })),
        generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
      });
      const parts: { text?: string; thought?: boolean }[] = j?.candidates?.[0]?.content?.parts ?? [];
      const teks = parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
      if (teks) return { teks: rapi(teks), oleh: "Gemini" };
    }
  if (env.OPENROUTER_API_KEY && env.OPENROUTER_MODEL) {
    const j = await kirim(ambil, "OpenRouter", "https://openrouter.ai/api/v1/chat/completions", { authorization: `Bearer ${env.OPENROUTER_API_KEY}` }, {
      model: env.OPENROUTER_MODEL,
      temperature: 0.2,
      messages: [{ role: "system", content: sistem }, ...giliran.map((g) => ({ role: g.dari === "user" ? "user" : "assistant", content: g.teks }))],
    });
    const teks = j?.choices?.[0]?.message?.content;
    if (typeof teks === "string" && teks.trim()) return { teks: rapi(teks.trim()), oleh: "OpenRouter" };
  }
  return null;
}

/** Riwayat dari klien = masukan tak tepercaya: ambil beberapa giliran terakhir yang bentuknya benar, dipotong panjangnya. */
export function bacaRiwayat(x: unknown): Giliran[] {
  if (!Array.isArray(x)) return [];
  const g = x
    .filter((m): m is Giliran => (m?.dari === "user" || m?.dari === "bot") && typeof m.teks === "string" && !!m.teks.trim())
    .slice(-MAKS_GILIRAN)
    .map((m) => ({ dari: m.dari, teks: m.teks.slice(0, 1500) }));
  return g.slice(Math.max(0, g.findIndex((m) => m.dari === "user"))); // giliran pertama harus dari pengguna
}

const catatan = new Map<string, number[]>();
/** Dihitung per instance server, di memori. */
export function lolosLaju(uid: string, now = Date.now()) {
  const l = saringLaju(catatan.get(uid) ?? [], now);
  catatan.set(uid, l.catatan);
  return l.lolos;
}
