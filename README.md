# Familia: Arsip Keluarga (Next.js + Firebase)

Satu repo berisi dua bagian yang tidak saling terhubung:

| Bagian | Peran | Masuk lewat | Data |
| --- | --- | --- | --- |
| **Aplikasi keluarga (KBT)** | Kepala Keluarga dan Anggota | `/login` | yang diisi keluarga sendiri: `users`, `arsip`, `pengajuan` (versi), `berkas`, `asuransi`, `resep`, `audit`, dll. |
| **Dashboard BI kuliah** | Superrole | `/admin/masuk` (Google saja) | `stats/*` dan `bi_*`, seluruhnya dari dataset simulasi lewat `pnpm seed` |

Superrole tidak bisa membaca data aplikasi, dan Kepala/Anggota tidak bisa membaca data BI. Pemisahan ini dijaga `firestore.rules`.
Dataset simulasi juga tidak pernah ditulis ke aplikasi: `pnpm seed` hanya mengisi `stats/*`, `bi_*`, dan akun BI. Ruang keluarga baru mulai kosong.
Alur pengajuan → pemeriksaan (Menunggu, Disetujui, Revisi) hanya ada di BI. Di aplikasi, Kepala menekan **Simpan** dan dokumennya langsung tersimpan.

Pola MVC (`models/` data Firestore, `controllers/` logika BI & auth, `app/` + `components/` = view), Poppins, React-Icons.

## Menjalankan dengan Firebase asli

1. Buat project di [Firebase Console](https://console.firebase.google.com).
   - **Authentication → Sign-in method**: aktifkan *Email/Password* dan *Google*.
   - **Firestore Database**: buat database (mode production).
   - **Project settings → Your apps**: tambah *Web app*, salin config.
2. `cp .env.local.example .env.local`, isi nilai `NEXT_PUBLIC_FIREBASE_*`.
3. Untuk seed dan route server: *Project settings → Service accounts → Generate new private key*, simpan sebagai
   `service-account.json` (sudah di-gitignore).
4. Jalankan:
   ```bash
   pnpm install
   pnpm seed            # akun BI + data BI dari data/seed.json
   pnpm rules:deploy    # terbitkan firestore.rules dan indeksnya (butuh login firebase-tools; cara lewat Console di bawah)
   pnpm dev
   ```
5. Login di `http://localhost:3000/login`. "Lupa kata sandi" dan "Ubah kata sandi lewat email" memakai
   `sendPasswordResetEmail` Firebase (template email bisa diubah di *Authentication → Templates*).

## Menerbitkan ulang `firestore.rules`

Wajib dilakukan setiap kali `firestore.rules` berubah. Tanpa ini aturan lama tetap berlaku, dan sebagian halaman ditolak
(*Missing or insufficient permissions*).

1. Buka [Firebase Console](https://console.firebase.google.com), pilih project, lalu **Firestore Database → Rules**.
2. Hapus isi editor, tempel seluruh isi `firestore.rules` dari repo ini, lalu klik **Publish**.
3. Tunggu sekitar satu menit, lalu muat ulang aplikasi.

Urutan yang aman: `pnpm seed` (mengisi `bi_*`), `pnpm lengkapi-arsip` bila ada arsip lama, lalu terbitkan aturan dan deploy aplikasi
berdekatan. Aplikasi versi lama tidak bisa menyimpan arsip dengan aturan baru, dan sebaliknya.

### Arsip yang disimpan sebelum aturan ini

Kategori dan pilihan dibagikan sekarang dicatat di setiap arsip, dan Anggota hanya bisa membaca arsip yang punya catatan itu. Untuk arsip
lama, jalankan sekali:

```bash
pnpm lengkapi-arsip
```

Skrip ini memakai pilihan dibagikan dari versi terbaru dan menutup versi yang lebih lama untuk Anggota. Data BI tidak disentuh, tidak ada
yang dihapus, dan skripnya aman dijalankan ulang.

### Indeks riwayat (opsional)

Halaman Kepala mengambil 200 aktivitas terbaru. Tanpa indeks di `firestore.indexes.json`, seluruh riwayat ruang dibaca dulu, jadi kuota baca
lebih cepat habis. `pnpm rules:deploy` membuat indeks itu. Lewat Console: **Firestore Database → Indexes → Create index**, koleksi `audit`,
kolom `id_ruang` Ascending lalu `waktu` Descending, cakupan Collection.

## Akun

- **Kepala Keluarga** daftar sendiri di `/daftar` dan otomatis mendapat ruang baru `R-xxxxxx`.
- **Anggota** daftar di `/daftar` dengan email Kepala Keluarganya, lalu membuka tautan verifikasi di emailnya. Setelah itu permintaannya
  terkirim, dan statusnya *Menunggu* sampai Kepala menyetujui di *Anggota & Akses → Permintaan bergabung*. Kepala juga bisa mengundang langsung.
- Kepala bisa **mengeluarkan** Anggota di halaman yang sama. Aksesnya langsung ditutup, akunnya tidak dihapus, dan bisa diaktifkan lagi.
- Pendaftaran yang terputus tidak mengunci email: daftar lagi dengan email dan kata sandi yang sama untuk melanjutkannya.
- **Superrole (akun BI)** dibuat `pnpm seed` untuk setiap email di `CHATBOT_BI_ALLOWED_EMAILS`: tanpa kata sandi, email
  terverifikasi, tanpa `id_ruang`. Peran ini tidak bisa dipilih saat daftar.
- Satu email hanya punya satu peran. Bila email BI sudah dipakai akun Kepala/Anggota, seed menampilkan peringatan dan tidak
  mengubah akun itu. Pakai email lain untuk BI, atau untuk aplikasi.
- Seed tidak membuat, menghapus, atau mengubah akun Kepala/Anggota. Variabel `SEED_*` lama di `.env.local` tidak dipakai lagi.
- Login Google di `/login` hanya untuk email yang sudah terdaftar.
- Login yang gagal mengosongkan email dan kata sandi, menutup sesinya, dan menghapus akun Google yang baru terbentuk oleh percobaan itu.
- Data di layar diperbarui otomatis. Kalau Firestore menolak (misalnya aturan belum terbit), aplikasi mencoba lagi setiap 10 detik (`lib/pantau.ts`).

### Membersihkan data contoh lama

Versi sebelumnya bisa menyalin dataset ke aplikasi sebagai keluarga demo R-DEMO. Untuk menghapusnya:

```bash
pnpm bersihkan-demo            # menampilkan daftar, belum menghapus
pnpm bersihkan-demo --hapus    # menghapus permanen
```

Yang dihapus hanya dokumen contoh dari seed. Arsip yang sudah kamu perbarui, resep yang sudah kamu ubah, akun, dan data BI tidak disentuh.

## Unggah dokumen dan salinan ber-watermark

**Unggah (Kepala).** Di *Arsip & Slot → isi/perbarui slot*, Kepala bisa melampirkan satu berkas PDF, JPG, atau PNG, **maksimal 5 MB**.
Jenis berkas diperiksa dari byte awalnya, bukan hanya ekstensinya. PDF bersandi atau rusak ditolak karena tidak bisa diberi watermark.
Versi baru tanpa berkas baru tetap memakai berkas versi sebelumnya. Satu slot hanya punya satu arsip, juga bila dua perangkat menyimpan
bersamaan. Keterangan versi lama tetap bisa dibaca Kepala di *Riwayat pembaruan*.

**Penyimpanan.** Tanpa Firebase Storage. Berkas dipecah menjadi potongan base64 (maks. 700 KB) di `berkas/{id}/bagian/{n}`,
dan metadata `berkas/{id}` ditulis paling akhir. Bila unggahan gagal, potongan yang sudah tertulis dihapus. Bila tab ditutup di
tengah unggahan, potongan yatim bisa tertinggal di Firestore; tidak ada yang bisa membukanya, tetapi tetap memakai kuota.
Satu berkas 5 MB memakai sekitar 7 MB kuota Firestore (paket gratis: 1 GB).

**Unduh.** Kepala bisa membuka berkas asli. Anggota hanya mendapat salinan dari `GET /api/berkas/<id>/unduh`:

1. Server memeriksa ID token, status aktif, ruang, akses kategori, dan bahwa berkas itu milik versi terakhir dan dibagikan.
   Selain itu dijawab 403.
2. Server merakit potongan lalu menempelkan watermark diagonal berulang di setiap halaman: nama, email, id ruang, waktu unduh
   (WIB), dan "Familia - salinan terbatas". Gambar diubah menjadi PDF satu halaman.
3. Unduhan dicatat di audit dan terlihat Kepala di *Riwayat Arsip → Riwayat unduhan*. Batasnya 20 permintaan per menit per
   pengguna, dan pratinjau ikut dihitung.

`firestore.rules` menolak Anggota membaca potongan berkas, jadi berkas asli tidak bisa diambil lewat SDK Firebase.

**Batasan watermark.** Watermark menyulitkan dan melacak penyebaran, bukan perlindungan mutlak terhadap tangkapan layar. Orang yang
paham teknis juga bisa menghapus lapisan teks dari PDF. Karakter di luar huruf Latin pada nama dicetak sebagai "?".

## Slot aplikasi dan 14 slot BI

| Katalog | Isi | Dipakai oleh |
| --- | --- | --- |
| `SLOTS` (`models/slots.ts`) | 14 slot acuan dari sheet Kebutuhan | statistik, seed, semua halaman BI. **Jangan diubah** |
| `SLOT_APLIKASI` (`models/slotAplikasi.ts`) | 14 slot itu + D06, D07, D08 | hanya halaman Kepala dan Anggota |

Slot aplikasi baru ditambahkan di `slotAplikasi.ts`. `pnpm selfcheck` gagal bila isi `SLOTS` berubah atau kode BI menyebut slot tambahan.
Karena itu kelengkapan di dashboard Kepala dihitung dari 17 slot, sedangkan BI tetap 14.

## Asuransi, visibilitas, dan Keperluan Darurat

| Slot | Isi | Keperluan bawaan | Visibilitas bawaan |
| --- | --- | --- | --- |
| D06 Polis Asuransi Kesehatan | polis kesehatan | Sakit | Dibagikan |
| D07 Polis Asuransi Jiwa | polis jiwa | Meninggal dunia | Hanya Kepala |
| D08 Klaim & Kontak Penting Asuransi | formulir klaim, kontak agen (nomor polis dan tanggal boleh kosong) | Umum | Dibagikan |

**Data asuransi** diisi di formulir unggah yang sama. Penerima manfaat cukup nama perannya, mis. "Istri". Karena aturan Firestore tidak bisa
menyembunyikan sebagian kolom, datanya dipisah per dokumen:

| Dokumen | Isi | Yang bisa membaca |
| --- | --- | --- |
| `asuransi/{versi}` | data umum, nomor polis tersamar (4 karakter terakhir) | Kepala; Anggota dengan akses Dokumen bila dibagikan |
| `asuransi/{versi}/rahasia/nomor` | nomor polis lengkap | Kepala |
| `asuransi/{versi}/rahasia/nilai` | nilai pertanggungan | Kepala; Anggota yang juga punya akses Nilai aset |

Penyamaran ini berlaku untuk data di aplikasi. Isi PDF polis yang dibagikan tetap terbaca utuh, termasuk nomor dan nilainya. Bila itu tidak
boleh dilihat Anggota, pilih *Hanya Kepala*.

**Visibilitas per berkas** (*Dibagikan ke Anggota* / *Hanya Kepala*) dipilih saat mengunggah di slot mana pun dan bisa diganti di
*Riwayat Arsip → detail arsip*. Pilihan itu berlaku untuk versi terbaru; versi lama selalu tertutup bagi Anggota. `firestore.rules` dan route
unduh sama-sama memeriksanya, termasuk untuk judul dan lokasi arsip.

**Keperluan Darurat** (`/anggota/darurat`) menampilkan berkas yang dibagikan, untuk Anggota dengan akses Dokumen:

- *Jika ada yang sakit*: Kartu BPJS (D04) dan polis dengan keperluan Sakit.
- *Jika ada yang meninggal dunia*: Akta Kematian / Surat Waris (D05) dan polis dengan keperluan Meninggal dunia.
- Keperluan Umum tampil di keduanya.

**Segera berakhir**: kartu *Asuransi keluarga* di dashboard Kepala menandai polis yang berakhir dalam 60 hari (WIB).

## Resep keluarga

Kepala menambah, mengubah, dan menghapus resep di `/kepala/resep`; tiap perubahan masuk audit. Foto opsional: JPG/PNG, maksimal 2 MB, disimpan
dengan sistem berkas yang sama. Foto lama dihapus saat diganti. Anggota dengan akses Kenangan membaca resep dan mengunduhnya sebagai PDF
ber-watermark dari `GET /api/resep/<id>/unduh`. Batas 20 per menitnya dihitung bersama unduhan berkas. Foto hanya tampil di PDF.

## Data dari Excel

`data/seed.json` sudah disertakan. Untuk membangun ulang dari dataset mentah (butuh Python + pandas, scikit-learn, scipy, xgboost):

```bash
pnpm prepare-data "path/ke/Familia - Dataset Mentah SIMULASI.xlsx"
```

Skrip membersihkan data (duplikat, format tanggal/angka, keputusan ganda, anomali waktu), melatih XGBoost vs baseline median,
clustering Ward, dan perbandingan BoW vs TF-IDF untuk halaman Analitik.
Setelah `data/seed.json` berubah, jalankan `pnpm seed` agar dashboard BI ikut berubah.

## Akses dashboard BI (login Google)

`/admin` dan `POST /api/bi-chat` hanya terbuka bila **semua** syarat ini terpenuhi: masuk lewat Google, email terverifikasi, email ada
di `CHATBOT_BI_ALLOWED_EMAILS`, dan `users/<uid>` berperan `superrole` serta aktif. Pemeriksaannya di server (`periksaAkses` di
`models/biServer.ts`). Halaman `/admin/masuk` dan gerbang `/admin` menanyakannya lewat `GET /api/bi-akses`. `/admin` tanpa izin dialihkan ke `/admin/masuk`. Akun yang tidak memenuhi syarat dikeluarkan dengan pesan "Akun ini tidak diizinkan
mengakses dashboard BI", dan server membalas 403.

**Menambah email izin**

1. Tambahkan email (huruf kecil, dipisah koma) ke `CHATBOT_BI_ALLOWED_EMAILS` di `.env.local` dan di Vercel.
2. Jalankan `pnpm seed` supaya akun BI-nya dibuat. Seed juga menulis ulang data BI.
3. Mulai ulang `pnpm dev`, atau deploy ulang di Vercel.

**Batasan yang perlu diketahui**

- Login BI butuh kredensial server (`FIREBASE_SERVICE_ACCOUNT` di Vercel). Tanpa itu muncul pesan bahwa izin belum bisa diperiksa.
- `firestore.rules` tidak memeriksa daftar izin atau cara masuk. Akun yang berperan superrole di `users/<uid>` tetap bisa membaca `stats/*`
  dan `bi_*` langsung lewat SDK Firebase. Karena itu akun superrole dibuat tanpa kata sandi; jangan beri peran superrole ke akun lain. Menghapus email dari daftar
  izin tidak menghapus akunnya; hapus juga akunnya di Firebase Console → Authentication.

## Alur dashboard BI (Superrole)

Menu: Ringkasan Sistem, Analitik & Model, Data Storytelling, Chatbot BI, Daftar Arsip (data simulasi).

| Dari | Klik | Ke |
| --- | --- | --- |
| Ringkasan Sistem (`/admin`) | Kartu **R² XGBoost (data uji)** | Evaluasi Model (`/admin/analitik/evaluasi`) |
| Ringkasan Sistem | Kartu ruang, kelengkapan, pengajuan menunggu, atau median durasi | Data Storytelling (`/admin/cerita`) |
| Evaluasi Model | **Kembali ke Ringkasan** | Ringkasan Sistem |
| Ringkasan Sistem | Tombol robot di kanan bawah | Chatbot BI (`/admin/asisten`) |
| Grafik Pengajuan dan keputusan (tahun → kuartal → bulan → tanggal) | **Drill through**, atau batang tanggal | Detail periode yang dipilih (`/admin/detail?waktu=2026.Q1.Mar`) |

Isi Ringkasan Sistem: lima kartu KPI, grafik batang drill, donat status slot, batang kelengkapan (kategori → slot), garis kelengkapan per
kuartal, kolom pengajuan per hari, kolom bertumpuk antrean, histogram durasi, dan sebaran ruang. Kartu KPI menampilkan perubahan dari periode
sebelumnya. Tanpa filter periode, pembandingnya kuartal sebelum kuartal terakhir, dan median durasi tidak dibandingkan.

**Rumus ukuran (DAX)** di bawah grafik adalah padanan rumus KPI untuk Power BI (`controllers/daxBI.ts`). Dashboard tidak menjalankan DAX:
angkanya dihitung `prepare_data.py` dan `controllers/filterBI.ts`. Rumusnya belum pernah dijalankan di Power BI. Kalau cara hitung berubah,
ubah juga rumusnya.

Filter aktif ikut terbawa di query string (`?kategori=&tahun=&kuartal=&kelompok=`). Metrik model tidak dipengaruhi filter.

- **Evaluasi Model** membandingkan XGBoost dengan baseline (median data latih) pada baris uji yang sama: R², MAE, RMSE, MAPE,
  jumlah dan rentang tanggal data uji, serta scatter aktual (X) vs prediksi (Y) dengan garis y = x. Sumbernya `stats/model`,
  kunci `evaluasi`, yang dihitung dan diperiksa dengan asersi di `prepare_data.py`. Data latih = keputusan sebelum 1 Sep 2026;
  data uji = pengajuan Sep sampai Nov 2026 yang diputus sebelum 1 Des 2026.
  Pada seed bawaan: R² XGBoost **0,721** dan R² baseline **-0,001** (n = 551).
- **Data Storytelling** berpusat pada satu temuan: antrean pengajuan yang menunggu. Isinya judul satu kalimat, grafik garis per
  akhir kuartal, alasan pentingnya, dan satu rekomendasi. Teks dan angkanya dihitung `temuanAntrean` (`controllers/ceritaBI.ts`)
  dari `stats/system` sesuai filter. Gambaran sistem, linimasa kasus, aksi, dan simulasi ada di bawahnya dalam keadaan terlipat.
- Seed lama tanpa `model.evaluasi` tetap menampilkan metrik, tetapi rentang tanggal data uji baru muncul setelah
  `pnpm prepare-data` lalu `pnpm seed`.

## Uji lokal tanpa project Firebase (emulator)

```bash
npx -y firebase-tools@14 emulators:start --only auth,firestore --project demo-familia   # butuh Java; tutup dengan Ctrl+C
```

Lalu jalankan dev dengan env `NEXT_PUBLIC_USE_EMULATOR=1`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-familia`
(plus `NEXT_PUBLIC_FIREBASE_API_KEY=demo-key`, `NEXT_PUBLIC_FIREBASE_APP_ID=demo-app`), dan seed dengan `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`.
Email reset di emulator tidak terkirim, tautannya muncul di Emulator UI.

`pnpm selfcheck` menguji logika dashboard dan chatbot, validasi/pemotongan berkas, izin route unduh, isi watermark, PDF resep, katalog slot, data asuransi, dan (bila emulator
menyala di port 8080) aturan Firestore serta alur simpan, daftar, dan undang (`scripts/alurcheck.mjs`). Tanpa emulator, bagian itu dilewati dengan pemberitahuan. `pnpm rulescheck` menguji bagian itu saja dan
menyalakan emulatornya sendiri (butuh Java), jadi matikan emulator lain lebih dulu. Bila muncul "port taken", hentikan proses `java`
yang tertinggal dari emulator sebelumnya.

## Chatbot BI (Superrole, `/admin/asisten`)

Tanya-jawab bebas atas data dashboard. Halaman mengirim pertanyaan dan ID token ke `POST /api/bi-chat`. Server memeriksa akses, membaca
`stats/*` dan metadata R-DEMO simulasi (`bi_*`), menyusun konteks sesuai filter aktif (`controllers/konteksBI.ts`), lalu mencoba berurutan:

1. **Gemini** (`GEMINI_API_KEY`): `gemini-flash-lite-latest` (cepat), lalu `gemini-flash-latest`.
2. **OpenRouter**, bila `OPENROUTER_API_KEY` dan `OPENROUTER_MODEL` terisi.
3. **Aturan lokal** (`jawabBI` di `controllers/chatBI.ts`), tanpa layanan luar.

Label "Dijawab oleh" di bawah jawaban menunjukkan yang dipakai. Batasnya 500 karakter per pertanyaan dan 20 pertanyaan per menit per
pengguna; hitungan ini disimpan di memori tiap instance server. Enam pesan terakhir ikut dikirim supaya pertanyaan lanjutan dipahami.
Jawaban AI bisa keliru, jadi cocokkan angka penting dengan kartu sumbernya.

### Membuat kunci Gemini

1. Buka [Google AI Studio](https://aistudio.google.com/apikey), masuk, lalu pilih **Create API key**.
2. Isi `GEMINI_API_KEY` di `.env.local` (lokal) dan di Vercel. Jangan beri awalan `NEXT_PUBLIC_` dan jangan di-commit.
3. Mulai ulang server. Bila label masih "Aturan lokal", lihat log server: status 429 berarti kuota habis, 400 atau 403 berarti kunci salah.

### Batas akses

- **Sumber data**: hanya agregat anonim semua ruang (`stats/system`, `stats/slot`, `stats/waktu`, `stats/model`) lewat
  `ringkasBI`, ringkasan `stats/cluster` dan `stats/nlp`, serta metadata ruang **R-DEMO** (status, slot, versi, waktu).
- Yang dikirim ke Gemini/OpenRouter: pertanyaan, riwayat singkat, angka agregat, dan metadata R-DEMO (id arsip, slot acuan, status, versi,
  tanggal). Judul arsip, nama orang, lokasi, catatan, isi dokumen, dan nilai aset tidak pernah diambil dari Firestore untuk fitur ini.
- Jawaban aturan lokal menampilkan baris **"Kueri yang dipakai"**; jawaban AI menyebut kartu atau halaman sumbernya.
- Angka jawaban aturan lokal sama persis dengan kartu Ringkasan Sistem untuk filter yang sama (memakai `ringkasBI` dan format yang sama).
  Tombol **"Lihat kartunya"** membuka `/admin?…&sorot=<kartu>` yang menyorot kartu sumber. Untuk pertanyaan arsip R-DEMO,
  tautannya ke `/admin/arsip` atau `/admin/arsip/<id_arsip>`.
- Ditolak dengan "Maaf, datanya tidak tersedia" dan alasan singkat: nilai aset/harga/uang, nama orang, nomor identitas
  (NIK, KTP, KK, paspor, NPWP), isi dokumen, dan ruang selain R-DEMO. Pertanyaan di luar ukuran yang dikenal, atau filter
  yang tidak ada di data, juga dijawab "datanya tidak tersedia". Angka tidak pernah dikarang.

### Daftar sinonim (aturan lokal)

Disimpan di satu objek `SINONIM_BI` di `controllers/chatBI.ts`. Tambah atau ubah kata di sana. Urutan kunci menentukan
prioritas, dan akhiran "-nya" dikenali otomatis.

| Ukuran | Sinonim |
| --- | --- |
| menunggu | menunggu, antre, antrean, antrian, pending, belum diputus, belum diperiksa |
| kosong | kosong, belum terisi, belum diisi, belum ada, hilang |
| durasi | durasi, waktu penanganan, lama keputusan, lama proses, waktu keputusan |
| usia | usia, umur, kedaluwarsa, lama tidak diperbarui, usang, usia pembaruan |
| revisi | revisi, ditolak, perbaiki, diperbaiki |
| disetujui | disetujui, lolos, approved, diterima |
| ruang | ruang aktif, jumlah ruang, berapa ruang, banyak ruang |
| model | r2, r², mae, rmse, mape, akurasi model, akurasi, model prediksi |
| cluster | cluster, klaster, kelompok ruang (digabung dengan ukuran lain = bandingkan antar kelompok) |
| kelengkapan | kelengkapan, lengkap, progres, persen terisi, terisi, persentase |
| ramai | kapan, teramai, paling ramai, hari apa, bulan apa, tanggal berapa (puncak pengajuan dan keputusan) |

### Cara kerja konteks

- **Filter aktif = URL** (`useFilterBI`). Kalau Asisten dibuka dari Ringkasan yang sedang terfilter, filter itu langsung dipakai.
- Pertanyaan lanjutan bisa mengubah filter: kategori ("Kalau hanya Dokumen?"), periode ("Bagaimana di 2026?", "Q2"),
  kelompok ruang ("Untuk kelompok K2?"), atau menghapusnya ("semua kategori", "semua periode", "reset"). Filter baru ditulis
  kembali ke URL, jadi Ringkasan dan menu lain ikut memakainya.
- Ukuran terakhir disimpan di konteks. Pertanyaan tanpa ukuran memakai ukuran sebelumnya, misalnya
  "Berapa arsip yang menunggu?" lalu "Kalau hanya Dokumen?" menjawab pengajuan menunggu dengan filter Dokumen.
- Lingkup berpindah ke R-DEMO bila pertanyaan menyebut "R-DEMO" atau id arsip (AR-04), dan kembali ke agregat dengan
  "semua ruang". Chip **Konteks aktif** menampilkan lingkup, filter, dan ukuran. **Reset konteks** menghapus semuanya.

## Sumber data BI

Semua data BI berasal dari **dataset simulasi**: Excel → `pnpm prepare-data` → `data/seed.json` → `pnpm seed` → Firestore. Tidak ada
yang dibaca dari aplikasi keluarga, dan keputusan Kepala tidak mengubah dashboard BI.

| Koleksi | Isi |
| --- | --- |
| `stats/*` | agregat anonim semua ruang simulasi, metrik model, clustering, NLP |
| `bi_arsip`, `bi_pengajuan`, `bi_pemeriksaan` | metadata ruang contoh R-DEMO: id, slot, versi, waktu, keputusan. Tanpa judul, lokasi, atau nama |

Panel **Sumber dan kualitas data** di bagian bawah Ringkasan Sistem menampilkan waktu seed terakhir dan menjelaskan tiga mode. Hanya mode pertama yang
dipakai; dua lainnya penjelasan konsep dan tidak tersambung ke aplikasi.

| Mode | Konsep |
| --- | --- |
| **Demo statis** (dipakai) | Data dari dataset simulasi, berubah hanya saat seed ulang. |
| **Pembaruan ekspor** | Sistem sumber mengekspor data berkala, lalu agregat dibangun ulang. |
| **Integrasi otomatis** | Agregat dihitung ulang otomatis setiap ada kejadian baru di sistem sumber. |

Tombol **CSV** di kartu Ringkasan Sistem mengunduh agregat sesuai filter aktif.

## Deploy ke Vercel

1. Impor repo di Vercel, lalu isi **Settings → Environment Variables**:

   | Variabel | Isi |
   | --- | --- |
   | `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | sama dengan `.env.local` |
   | `CHATBOT_BI_ALLOWED_EMAILS` | daftar email izin BI |
   | `FIREBASE_SERVICE_ACCOUNT` | seluruh isi `service-account.json` dalam satu baris (tandai *Sensitive*). **Wajib**: tanpa ini unduhan ber-watermark, login BI, dan Chatbot BI gagal |
   | `GEMINI_API_KEY` | kunci Gemini (tandai *Sensitive*) |
   | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | opsional, cadangan |

   `GOOGLE_APPLICATION_CREDENTIALS` tidak perlu di Vercel; seed dijalankan dari komputer sendiri.
2. Deploy. Setiap perubahan variabel butuh **Redeploy**.
3. Di Firebase Console, buka **Authentication → Settings → Authorized domains → Add domain**, lalu isi domain Vercel
   (mis. `familia.vercel.app`, tanpa `https://`). Tanpa ini jendela login Google ditolak dengan `auth/unauthorized-domain`.
4. Pastikan provider **Google** aktif di **Authentication → Sign-in method**.

## Skrip demo UAS

1. Buka `/admin` tanpa login: diarahkan ke `/admin/masuk`.
2. Di sana hanya ada tombol Google. Masuk dengan akun Google di luar daftar: ditolak dengan pesan izin.
3. Masuk dengan akun yang diizinkan: Ringkasan Sistem terbuka. Tunjukkan empat kartu KPI dan kartu R² (0,721).
4. Klik kartu **R²**: tabel XGBoost vs baseline dan scatter y = x. Klik **Kembali ke Ringkasan**.
5. Di grafik **Pengajuan dan keputusan**, klik tahun, kuartal, lalu bulan (drill down), dan **Drill up** untuk kembali. Klik **Drill through** atau batang tanggal untuk membuka halaman rincian. Buka **Rumus ukuran (DAX)** kalau penguji menanyakan cara hitung KPI.
6. Pilih filter **Dokumen**, klik kartu **Pengajuan menunggu**: Data Storytelling memakai filter yang sama.
7. Klik tombol robot di kanan bawah Ringkasan Sistem untuk membuka Chatbot BI, lalu tanyakan berurutan:
   - "Kapan pengajuan paling tinggi?"
   - "Berapa pengajuan yang menunggu?" lalu "Kalau hanya Dokumen?" (pertanyaan lanjutan)
   - "Bandingkan kelengkapan 2025 dan 2026" dan "Kenapa XGBoost lebih baik dari baseline?" (pertanyaan bebas)
   - "Berapa nilai aset keluarga?" (harus dijawab datanya tidak tersedia)
8. Tunjukkan label **Dijawab oleh** dan cocokkan satu angka dengan kartunya.
9. Buka `/login`: hanya ada tab **Kepala Keluarga** dan **Anggota**. Masuk sebagai Kepala, unggah berkas di satu slot, lalu klik **Simpan**.
10. Masuk sebagai Anggota di browser lain: buka dokumennya, klik **Unduh (ber-watermark)**, dan tunjukkan nama serta email di PDF.
11. Kembali ke Kepala: unduhan tadi tercatat di **Riwayat Arsip → Riwayat unduhan**.
