# Rekrutmen Staff Keuangan / Kasir — RSU Trimedika Ketapang

Aplikasi seleksi rekrutmen Staff Keuangan / Kasir untuk **RSU Trimedika Ketapang** berbasis React, Vite, Tailwind CSS, dan Express.

## Fitur Utama

- **Portal Ujian Kandidat**: Registrasi langsung (Nama Lengkap, Nomor HP, Email) dengan batas waktu ketat 45 menit, auto-submit saat waktu habis, dan deteksi perpindahan tab.
- **4 Bagian Penilaian Terintegrasi**:
  1. **Pilihan Ganda**: 30 soal akuntansi kasir, perhitungan kembalian/diskon/PPN, EDC/QRIS, dan SOP pelayanan dengan penilaian otomatis di server.
  2. **Isian Singkat**: 3 studi situasi lapangan.
  3. **Essay Kepribadian**: 3 soal evaluasi integritas dan pelayanan.
  4. **Tes Praktik Excel**: 5 study case keuangan rumah sakit interaktif di dalam aplikasi (`SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `ROUND`, `IF`, dan rumus aritmetika).
- **Console Admin HR (`#admin`)**:
  - Login dengan username & password (pengaturan awal sekali jalan atau melalui environment variables `ADMIN_USERNAME` & `ADMIN_PASSWORD`).
  - Laporan hasil kandidat, detail audit jawaban & spreadsheet Excel, ekspor CSV, cetak laporan, dan **Penilaian Interview HR** (5 aspek rubrik skala 1–5 + skor gabungan akhir 60% tes / 40% interview).
  - Sinkronisasi opsional ke Google Sheets (4 tab worksheet: `Hasil_Kandidat`, `Evaluasi_Kepribadian`, `Tes_Excel_5_Kasus`, `Penilaian_Interview`).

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
