const tz = "Asia/Jakarta";

/** "17 Des 2026, 16.55" (WIB) */
export const fmtWaktu = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso))
    : "-";

/** "17 Des 2026" */
export const fmtTanggal = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: tz }).format(new Date(iso)) : "-";

/** "2026-12-17": tanggal hari ini menurut WIB, bisa dibandingkan langsung dengan isian tanggal. */
export const hariIniWIB = (now = new Date()) => new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

export const fmtAngka = (n: number, digit = 1) => n.toLocaleString("id-ID", { maximumFractionDigits: digit });

export const inisial = (nama = "") =>
  nama
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

export function unduhCsv(nama: string, rows: object[]) {
  if (!rows.length) return;
  const head = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const csv = [head.join(","), ...rows.map((r) => head.map((h) => esc((r as Record<string, unknown>)[h])).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000); // unduhan baru dimulai setelah klik selesai diproses
}

/** Buang titik tengah dan tanda pisah panjang dari teks yang tidak ditulis di kode ini (jawaban AI, riwayat lama di Firestore). */
export const rapi = (s: string) =>
  s
    .replace(/^\s*[\u2013\u2014]\s*$/, "-")
    .replace(/(\d)\s*[\u2013\u2014]\s*(?=\d)/g, "$1-")
    .replace(/[^\S\n]*(?:[\u00b7\u2014]|\s\u2013\s|\s--\s)[^\S\n]*/g, ", ")
    .replace(/\u2013/g, "-");
