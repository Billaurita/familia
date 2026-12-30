// Siapa yang boleh membuka dashboard BI. Daftar emailnya hanya dibaca di server; daftar kosong = tidak ada yang diizinkan.
export const PESAN_DITOLAK = "Akun ini tidak diizinkan mengakses dashboard BI";

interface KlaimBI {
  email?: string | null;
  email_verified?: boolean;
  /** cara masuk sesi ini (klaim firebase.sign_in_provider), bukan sekadar provider yang tertaut */
  provider?: string | null;
}

export function emailDiizinkan(email: string | null | undefined, daftar = process.env.CHATBOT_BI_ALLOWED_EMAILS) {
  const e = email?.trim().toLowerCase();
  return !!e && (daftar ?? "").split(",").some((x) => x.trim().toLowerCase() === e);
}

export const bolehBI = (k: KlaimBI, daftar?: string) => k.email_verified === true && k.provider === "google.com" && emailDiizinkan(k.email, daftar);
