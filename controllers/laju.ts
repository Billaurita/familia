// Batas laju 20 permintaan per menit (murni): dipakai Chatbot BI (memori) dan route unduh berkas (Firestore).
const LAJU = { maks: 20, jendela: 60_000 };

/** `xs` = waktu permintaan sebelumnya. Mengembalikan apakah permintaan ini lolos dan catatan yang baru. */
export function saringLaju(xs: number[], now: number) {
  const baru = xs.filter((t) => now - t < LAJU.jendela);
  const lolos = baru.length < LAJU.maks;
  if (lolos) baru.push(now);
  return { lolos, catatan: baru };
}
