// Data Storytelling Superrole (murni): temuan utama antrean, dan peragaan perubahan satu keputusan di R-DEMO (data simulasi).
// Peragaan hanya menghitung ulang di memori; Firestore tidak pernah diubah dari sini.
import { KATEGORI } from "../models/slots.ts";
import type { StatsSystem } from "../models/statsTypes.ts";
import type { Arsip, Keputusan, Pemeriksaan, Pengajuan } from "../models/types.ts";
import { kodePeriode, USIA, type FilterBI } from "./filterBI.ts";
import { hitungRuang } from "./ruangController.ts";

export type KeputusanBaru = Keputusan | "Belum diputus";
interface Indikator {
  label: string;
  sebelum: string;
  sesudah: string;
  berubah: boolean;
}

/**
 * Temuan utama Data Storytelling: antrean menunggu per akhir kuartal (sampai akhir periode filter) dan porsi yang > 90 hari.
 * null = kombinasi filter tidak ada di data agregat. Judul dan rekomendasi mengikuti angka, termasuk saat antrean kosong atau turun.
 */
export function temuanAntrean(f: FilterBI, s: StatsSystem) {
  const p = kodePeriode(f), g = f.kelompok ?? "Semua", k = f.kategori ?? "Semua";
  const asof = s.periode?.find((x) => x.kode === p)?.asof;
  const kini = s.antrean?.[p]?.[g]?.[k], durasi = s.durasi?.[p]?.[g]?.[k];
  if (!asof || !kini || !durasi) return null;
  const jumlah = (a: typeof kini) => USIA.reduce((t, u) => t + a[u], 0);
  const titik = s.periode
    .filter((x) => x.kode.includes("-Q") && x.asof <= asof)
    .map((x) => ({ label: `${x.kode.slice(5)} ${x.kode.slice(2, 4)}`, asof: x.asof, total: jumlah(s.antrean[x.kode][g][k]), lama: s.antrean[x.kode][g][k][">90"] }));
  const total = jumlah(kini), lama = kini[">90"], persenLama = total ? Math.round((100 * lama) / total) : 0;
  const teratas = (xs: { nama: string; n: number }[]) => xs.sort((a, b) => b.n - a.n)[0];
  const usia = lama ? (a: typeof kini) => a[">90"] : jumlah;
  const kategori = teratas((f.kategori ? [f.kategori] : KATEGORI).map((x) => ({ nama: x as string, n: usia(s.antrean[p][g][x]) })));
  const kelompok = f.kelompok ? null : teratas(s.kelompok_ruang.map((x) => ({ nama: x.kelompok, n: usia(s.antrean[p][x.kelompok][k]) })));
  const awal = titik[0].total;
  const arah = titik.length < 2 || awal === total ? "" : `, dan antrean ${total > awal ? "naik" : "turun"} dari ${awal} menjadi ${total} versi dalam ${titik.length} kuartal`;
  const judul = !total
    ? "Tidak ada pengajuan yang menunggu keputusan"
    : lama
      ? `${persenLama}% pengajuan yang menunggu sudah lewat 90 hari tanpa keputusan${arah}`
      : `${total} pengajuan menunggu keputusan, belum ada yang lewat 90 hari${arah}`;
  const rekomendasi = !total
    ? "Tidak ada yang perlu dikejar. Periksa pengajuan baru seperti biasa."
    : lama
      ? `Putuskan lebih dulu ${lama} versi yang menunggu lebih dari 90 hari, mulai dari kategori ${kategori.nama} (${kategori.n} versi).`
      : `Putuskan ${total} versi yang menunggu sebelum melewati 90 hari, mulai dari kategori ${kategori.nama} (${kategori.n} versi).`;
  return { asof, titik, total, lama, persenLama, kategori, kelompok, medianJam: durasi.median_jam, judul, rekomendasi };
}

const jam = (n: number) => `${Math.round(n * 10) / 10} jam`;

/** Indikator yang dibandingkan; semuanya dihitung oleh hitungRuang (sama dengan dashboard ruang). */
function indikator(d: ReturnType<typeof hitungRuang>) {
  const k = d.kpi;
  return [
    ["Kelengkapan slot", `${k.persen}% (${k.terisi}/${k.total} slot)`],
    ["Slot kosong", `${d.kosong.length}`],
    ["Antrean menunggu (versi)", `${k.versiMenunggu}`],
    ["Arsip berstatus Menunggu", `${k.menunggu}`],
    ["Arsip berstatus Disetujui", `${k.disetujui}`],
    ["Arsip berstatus Revisi", `${k.revisi}`],
    ["Median durasi keputusan", jam(k.medianDurasiJam)],
    ["Median usia pembaruan", `${k.medianUsia} hari`],
    ["Arsip berusia lebih dari 90 hari", `${k.perluDitinjau}`],
  ] as const;
}

/**
 * Ubah keputusan satu versi lalu hitung ulang. Mengubah keputusan yang sudah ada mempertahankan waktu_putus-nya;
 * memutus versi yang menunggu memakai `now` sebagai waktu putus; "Belum diputus" menghapus keputusan.
 */
export function peragaanKeputusan(arsip: Arsip[], ver: Pengajuan[], cek: Pemeriksaan[], id_versi: string, baru: KeputusanBaru, now: Date) {
  const v = ver.find((x) => x.id_versi === id_versi);
  if (!v) return null;
  const lama = cek.find((c) => c.id_versi === id_versi);
  const cek2 = cek.filter((c) => c.id_versi !== id_versi);
  if (baru !== "Belum diputus")
    cek2.push({ id_cek: "SIMULASI", id_versi, id_ruang: v.id_ruang, waktu_putus: lama?.waktu_putus ?? now.toISOString(), keputusan: baru, catatan_proses: lama?.catatan_proses ?? null });
  const a = indikator(hitungRuang(arsip, ver, cek, now));
  const b = indikator(hitungRuang(arsip, ver, cek2, now));
  return {
    v,
    dari: (lama?.keputusan ?? "Belum diputus") as KeputusanBaru,
    indikator: a.map(([label, sebelum], i): Indikator => ({ label, sebelum, sesudah: b[i][1], berubah: sebelum !== b[i][1] })),
  };
}
