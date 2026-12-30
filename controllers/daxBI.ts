// Padanan DAX untuk ukuran di Ringkasan Sistem. Dashboard ini tidak menjalankan DAX: angkanya dihitung scripts/prepare_data.py
// dan controllers/filterBI.ts. Rumusnya ditampilkan supaya cara hitungnya bisa dibaca atau disalin ke Power BI.
export const MODEL_DAX =
  "Tabel mengikuti sheet Excel yang sudah dibersihkan: Ruang, Arsip, Pengajuan, Pemeriksaan, dan Kebutuhan (14 slot). Relasinya Ruang ke Arsip ke Pengajuan, lalu Pengajuan ke Pemeriksaan satu banding satu. Kalender berdiri sendiri tanpa relasi. Uji adalah tabel hasil prediksi pada data uji.";

export const DAX: { ukuran: string; rumus: string }[] = [
  { ukuran: "Ruang", rumus: "Jumlah Ruang = DISTINCTCOUNT(Ruang[id_ruang])" },
  {
    ukuran: "Kelengkapan",
    rumus: `Kelengkapan % =
VAR akhir = MAX(Kalender[Tanggal]) + 1
VAR terisi = CALCULATE(DISTINCTCOUNT(Pengajuan[id_arsip]), Pengajuan[waktu_ubah] < akhir)
RETURN DIVIDE(terisi, [Jumlah Ruang] * COUNTROWS(Kebutuhan))`,
  },
  {
    ukuran: "Pengajuan menunggu",
    rumus: `Menunggu =
VAR akhir = MAX(Kalender[Tanggal]) + 1
RETURN COUNTROWS(
    FILTER(
        Pengajuan,
        VAR putus = RELATED(Pemeriksaan[waktu_putus])
        RETURN Pengajuan[waktu_ubah] < akhir && (ISBLANK(putus) || putus >= akhir)
    )
)`,
  },
  {
    ukuran: "Perubahan dari kuartal sebelumnya",
    rumus: "Perubahan Menunggu = [Menunggu] - CALCULATE([Menunggu], PREVIOUSQUARTER(Kalender[Tanggal]))",
  },
  {
    ukuran: "Median durasi",
    rumus: `-- kolom hitung di tabel Pengajuan
durasi_jam =
VAR putus = RELATED(Pemeriksaan[waktu_putus])
RETURN IF(NOT ISBLANK(putus) && putus >= Pengajuan[waktu_ubah], (putus - Pengajuan[waktu_ubah]) * 24)

-- ukuran
Median Durasi = MEDIAN(Pengajuan[durasi_jam])
P90 Durasi = PERCENTILE.INC(Pengajuan[durasi_jam], 0.9)`,
  },
  {
    ukuran: "R² XGBoost",
    rumus: `R2 =
VAR rata = AVERAGE(Uji[aktual_jam])
RETURN 1 - DIVIDE(
    SUMX(Uji, (Uji[aktual_jam] - Uji[prediksi_jam]) ^ 2),
    SUMX(Uji, (Uji[aktual_jam] - rata) ^ 2)
)`,
  },
];
