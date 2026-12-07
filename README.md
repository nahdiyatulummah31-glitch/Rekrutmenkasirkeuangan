# Rekrutmen Staff Keuangan / Kasir — RSU Trimedika Ketapang

Aplikasi full-stack seleksi rekrutmen Staff Keuangan / Kasir untuk **RSU Trimedika Ketapang** berbasis React, Vite, Tailwind CSS, dan Node.js Express.

## Fitur Utama

- **Portal Ujian Kandidat**: Registrasi langsung (Nama Lengkap, Nomor HP, Email) dengan batas waktu ketat 45 menit, auto-submit saat waktu habis, dan deteksi perpindahan tab.
- **4 Bagian Penilaian Terintegrasi**:
  1. **Pilihan Ganda**: 40 soal hitung cepat kasir, akuntansi & keuangan rumah sakit, EDC/QRIS, dan SOP pelayanan dengan penilaian otomatis di server.
  2. **Isian Singkat**: 3 studi situasi lapangan.
  3. **Essay Kepribadian**: 3 soal evaluasi integritas dan pelayanan.
  4. **Tes Praktik Excel**: 5 study case keuangan rumah sakit interaktif di dalam aplikasi (`SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `ROUND`, `IF`, dan rumus aritmetika).
- **Console Admin HR (`#admin`)**:
  - Login dengan username & password (pengaturan awal sekali jalan atau melalui environment variables `ADMIN_USERNAME` & `ADMIN_PASSWORD`).
  - Laporan hasil kandidat, detail audit jawaban & spreadsheet Excel, ekspor CSV, cetak laporan, dan **Penilaian Interview HR** (5 aspek rubrik skala 1–5 + skor gabungan akhir 60% tes / 40% interview).
  - Sinkronisasi opsional ke Google Sheets (4 tab worksheet: `Hasil_Kandidat`, `Evaluasi_Kepribadian`, `Tes_Excel_5_Kasus`, `Penilaian_Interview`).

## Hosting & Database (GitHub Pages & Node.js)

1. **Mode GitHub Pages (Firebase Firestore)**: Saat dibuka melalui domain statis seperti **GitHub Pages (`*.github.io`)** di mana backend Node.js tidak tersedia, aplikasi otomatis menyimpan dan memuat seluruh data ujian kandidat, kunci duplikasi, penilaian interview HR, serta konfigurasi spreadsheet melalui **Firebase Firestore** (`firebase-applet-config.json` + `firestore.rules`).
   - Pastikan **Settings → Pages → Source** di GitHub dipilih ke **GitHub Actions**.
   - Untuk login Admin HR di GitHub Pages agar bisa verifikasi akun Google (`nahdiyatulummah31@gmail.com`) terhadap Firebase Firestore, tambahkan domain GitHub Pages Anda (mis. `nahdiyatulummah31-glitch.github.io`) ke **Firebase Console → Authentication → Settings → Authorized domains**.
2. **Mode Server Node.js (`server.ts`)**: Saat dijalankan di AI Studio, lokal, Render, Railway, atau Cloud Run (`npm run build && npm start`), endpoint `/api/*` dan penyimpanan lokal `data/spreadsheet_db.json` aktif secara penuh.

## Menjalankan Secara Lokal

Prasyarat: **Node.js >= 22.18.0**

```bash
# 1. Install dependensi
npm install

# 2. (Opsional) Salin .env.example ke .env untuk mengatur kredensial admin
cp .env.example .env

# 3. Jalankan mode pengembangan (port 3000)
npm run dev
```

## Build & Produksi

```bash
npm run lint
npm run build
npm start
```
