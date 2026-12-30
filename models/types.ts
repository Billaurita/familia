/** Role aplikasi keluarga (KBT). */
export type RoleAplikasi = "kepala" | "anggota";
/** superrole = akun dashboard BI kuliah, terpisah total dari aplikasi. */
export type Role = RoleAplikasi | "superrole";
export type Kategori = "Silsilah" | "Dokumen" | "Aset" | "Kenangan";
export type Keputusan = "Disetujui" | "Revisi";
/** Aplikasi keluarga hanya memakai Tersimpan/Kosong; keputusan dan Menunggu hanya ada di data BI. */
export type Status = Keputusan | "Menunggu" | "Tersimpan" | "Kosong";
/** Siapa yang bisa melihat satu versi dan berkasnya. Data lama tanpa kolom ini = Dibagikan. */
export type Visibilitas = "Dibagikan" | "Hanya Kepala";
export type Akses = Record<Kategori | "NilaiAset", boolean>;

export interface UserDoc {
  uid: string;
  nama: string;
  email: string;
  role: Role;
  id_ruang: string | null;
  keterangan?: string; // mis. "Anak, Jakarta"
  status: "Aktif" | "Nonaktif" | "Menunggu"; // Menunggu = anggota daftar sendiri, belum disetujui Kepala
  akses?: Akses;
  email_kepala?: string; // tujuan permintaan bergabung, diisi Anggota saat daftar
}

/** Permintaan bergabung anggota ke ruang Kepala Keluarga (id dokumen = uid anggota). */
export interface Gabung {
  uid: string;
  nama: string;
  email: string;
  email_kepala: string;
  keterangan: string;
  status: "Diproses" | "Disetujui" | "Ditolak";
  dikirim: string;
  diputus?: string;
}

export interface Slot {
  id_slot: string;
  kategori: Kategori;
  urutan_slot: number;
  nama: string;
}

export interface Arsip {
  id_arsip: string;
  id_ruang: string;
  id_slot: string;
  judul?: string;
  anggota_terkait?: string;
  lokasi?: string;
  pemegang?: string;
  tanggal_dokumen?: string;
  bentuk?: string[];
  catatan?: string;
  // salinan dari versi terakhir, dibaca firestore.rules (tidak ada di data BI)
  kategori?: Kategori;
  visibilitas?: Visibilitas;
  id_versi?: string;
}

export type MetadataArsip = Pick<Arsip, "judul" | "anggota_terkait" | "lokasi" | "pemegang" | "tanggal_dokumen" | "bentuk" | "catatan">;

export interface Pengajuan {
  id_versi: string;
  id_arsip: string;
  id_ruang: string;
  versi_ke: number;
  waktu_ubah: string; // ISO
  jumlah_elemen: number | null;
  diajukan_oleh?: string;
  id_berkas?: string; // berkas asli versi ini; versi tanpa berkas baru meneruskan berkas versi sebelumnya
  visibilitas?: Visibilitas;
  kategori?: Kategori;
  /** keterangan arsip saat versi ini disimpan */
  metadata?: MetadataArsip;
}

/** Metadata berkas/{id_berkas}. Isinya di berkas/{id_berkas}/bagian/{n} (base64). Foto resep: id_resep terisi, id_arsip dan id_versi "". */
export interface Berkas {
  id_berkas: string;
  id_ruang: string;
  id_arsip: string;
  id_versi: string;
  nama: string;
  mime: "application/pdf" | "image/jpeg" | "image/png";
  ukuran: number; // byte
  jumlah_bagian: number;
  diunggah_oleh: string; // uid
  waktu: string;
  id_resep?: string;
  visibilitas?: Visibilitas;
  kategori?: Kategori; // dibaca firestore.rules untuk memeriksa akses Anggota
}

export interface Pemeriksaan {
  id_cek: string;
  id_versi: string;
  id_ruang: string;
  waktu_putus: string; // ISO
  keputusan: Keputusan;
  catatan_proses: string | null;
}

export interface Permintaan {
  id: string;
  id_ruang: string;
  uid: string;
  nama: string;
  id_slot: string;
  keperluan: string;
  sebelum: string;
  bentuk: string;
  pesan: string;
  status: "Diproses" | "Selesai" | "Ditolak";
  dikirim: string;
  dilihat?: string;
  selesai?: string;
}

export type JenisAsuransi = "Kesehatan" | "Jiwa" | "Lainnya";
export type Keperluan = "Sakit" | "Meninggal dunia" | "Umum";

export interface IsianAsuransi {
  jenis: JenisAsuransi;
  penyedia: string;
  nomor: string;
  mulai: string; // YYYY-MM-DD
  berakhir: string; // YYYY-MM-DD, "" = seumur hidup
  penerima: string; // nama peran, mis. "Istri"
  kontak: string;
  nilai: number | null; // rupiah
  keperluan: Keperluan;
}

/** asuransi/{id_versi}: tanpa nomor lengkap dan nilai, keduanya di subkoleksi rahasia. */
export interface Asuransi extends Omit<IsianAsuransi, "nomor" | "nilai"> {
  id_versi: string;
  id_arsip: string;
  id_ruang: string;
  visibilitas: Visibilitas;
  nomor_samar: string;
}

export type AuditTipe = "arsip" | "role" | "akses" | "resep";
export interface Audit {
  id: string;
  waktu: string;
  uid: string;
  nama: string;
  id_ruang: string | null;
  tipe: AuditTipe;
  aktivitas: string;
  objek: string;
  hasil: string;
}

export interface Resep {
  id: string;
  nama: string;
  dari: string;
  asal: string;
  durasi: string;
  porsi: string;
  rasa: string;
  bahan: string[];
  langkah: string[];
  pesan: string;
  id_ruang: string;
  id_foto?: string; // berkas/{id_foto}
}
export type IsianResep = Omit<Resep, "id" | "id_ruang" | "id_foto">;
