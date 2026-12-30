// Kalkulator kemiripan kosinus di klien, meniru scikit-learn pada scripts/prepare_data.py:
// CountVectorizer(ngram_range=(1, 1)) dan TfidfVectorizer(ngram_range=(1, 2)) dengan setelan bawaan
// (huruf kecil, token = >= 2 karakter kata, tf mentah x idf, normalisasi L2). Kosakata & IDF dari stats/nlp.

/** Setara token_pattern sklearn r"(?u)\b\w\w+\b" setelah lowercase. */
export const tokenisasi = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) ?? [];

const ngram = (t: string[], n: 1 | 2) => (n === 1 ? t : [...t, ...t.slice(1).map((x, i) => `${t[i]} ${x}`)]);

function vektor(s: string, n: 1 | 2, bobot: (term: string) => number | undefined) {
  const v = new Map<string, number>();
  for (const g of ngram(tokenisasi(s), n)) {
    const w = bobot(g);
    if (w !== undefined) v.set(g, (v.get(g) ?? 0) + w); // istilah di luar kosakata diabaikan, seperti transform()
  }
  return v;
}

function kosinus(a: Map<string, number>, b: Map<string, number>) {
  let dot = 0;
  for (const [k, x] of a) dot += x * (b.get(k) ?? 0);
  const na = Math.hypot(...a.values()), nb = Math.hypot(...b.values());
  return na && nb ? dot / (na * nb) : 0; // vektor nol -> 0, sama dengan cosine_similarity
}

const bobotBow = (idf: Record<string, number>) => (t: string) => (!t.includes(" ") && t in idf ? 1 : undefined);
const bobotTfidf = (idf: Record<string, number>) => (t: string) => idf[t];

export function kemiripan(a: string, b: string, idf: Record<string, number>) {
  const [bow, tfidf] = [bobotBow(idf), bobotTfidf(idf)];
  return { bow: kosinus(vektor(a, 1, bow), vektor(b, 1, bow)), tfidf: kosinus(vektor(a, 2, tfidf), vektor(b, 2, tfidf)) };
}

/** Istilah yang dikenali tiap model untuk satu frasa (untuk penjelasan di UI). */
export const fiturFrasa = (s: string, idf: Record<string, number>) => ({
  bow: [...vektor(s, 1, bobotBow(idf)).keys()],
  tfidf: [...vektor(s, 2, bobotTfidf(idf)).keys()],
});
