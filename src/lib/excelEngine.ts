import type {
  ExcelCellEvaluation,
  ExcelCellTemplate,
  ExcelStudyCase,
} from '../types/recruitment.ts';

export const EXCEL_STUDY_CASES: ExcelStudyCase[] = [
  {
    id: 'case_1',
    number: 1,
    title: 'Rekap Pembayaran Rawat Jalan',
    subtitle: 'Hitung total tagihan pasien per poli serta total & rata-rata pendapatan.',
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rowCount: 9,
    initialGrid: {
      A1: { raw: 'No', readOnly: true, bold: true, highlight: 'header', align: 'center' },
      B1: { raw: 'Poli / Layanan', readOnly: true, bold: true, highlight: 'header', align: 'left' },
      C1: { raw: 'Biaya Tindakan', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      D1: { raw: 'Biaya Obat', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      E1: { raw: 'Diskon Asuransi', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      F1: { raw: 'Total Tagihan', readOnly: true, bold: true, highlight: 'header', align: 'right' },

      A2: { raw: '1', readOnly: true, align: 'center' },
      B2: { raw: 'Poli Umum', readOnly: true, align: 'left' },
      C2: { raw: '150000', readOnly: true, format: 'currency', align: 'right' },
      D2: { raw: '85000', readOnly: true, format: 'currency', align: 'right' },
      E2: { raw: '35000', readOnly: true, format: 'currency', align: 'right' },
      F2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A3: { raw: '2', readOnly: true, align: 'center' },
      B3: { raw: 'Poli Gigi', readOnly: true, align: 'left' },
      C3: { raw: '320000', readOnly: true, format: 'currency', align: 'right' },
      D3: { raw: '60000', readOnly: true, format: 'currency', align: 'right' },
      E3: { raw: '50000', readOnly: true, format: 'currency', align: 'right' },
      F3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A4: { raw: '3', readOnly: true, align: 'center' },
      B4: { raw: 'Poli Anak', readOnly: true, align: 'left' },
      C4: { raw: '180000', readOnly: true, format: 'currency', align: 'right' },
      D4: { raw: '120000', readOnly: true, format: 'currency', align: 'right' },
      E4: { raw: '0', readOnly: true, format: 'currency', align: 'right' },
      F4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A5: { raw: '4', readOnly: true, align: 'center' },
      B5: { raw: 'Laboratorium', readOnly: true, align: 'left' },
      C5: { raw: '250000', readOnly: true, format: 'currency', align: 'right' },
      D5: { raw: '0', readOnly: true, format: 'currency', align: 'right' },
      E5: { raw: '25000', readOnly: true, format: 'currency', align: 'right' },
      F5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      E7: { raw: 'Total Pendapatan', readOnly: true, bold: true, align: 'right' },
      F7: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },

      E8: { raw: 'Rata-rata Tagihan', readOnly: true, bold: true, align: 'right' },
      F8: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },
    },
    tasks: [
      { caseId: 'case_1', cell: 'F2', label: 'Tagihan Poli Umum', description: 'Rumus: Biaya Tindakan + Obat - Diskon (=C2+D2-E2)', expectedValue: 200000, requiresFormula: true, formulaExample: '=C2+D2-E2', points: 15 },
      { caseId: 'case_1', cell: 'F3', label: 'Tagihan Poli Gigi', description: 'Hitung total tagihan baris 3 (=C3+D3-E3)', expectedValue: 330000, requiresFormula: true, formulaExample: '=C3+D3-E3', points: 15 },
      { caseId: 'case_1', cell: 'F4', label: 'Tagihan Poli Anak', description: 'Hitung total tagihan baris 4 (=C4+D4-E4)', expectedValue: 300000, requiresFormula: true, formulaExample: '=C4+D4-E4', points: 15 },
      { caseId: 'case_1', cell: 'F5', label: 'Tagihan Laboratorium', description: 'Hitung total tagihan baris 5 (=C5+D5-E5)', expectedValue: 225000, requiresFormula: true, formulaExample: '=C5+D5-E5', points: 15 },
      { caseId: 'case_1', cell: 'F7', label: 'Total Pendapatan', description: 'Jumlahkan F2 sampai F5 dengan =SUM(F2:F5)', expectedValue: 1055000, requiresFormula: true, formulaExample: '=SUM(F2:F5)', points: 20 },
      { caseId: 'case_1', cell: 'F8', label: 'Rata-rata Tagihan', description: 'Hitung rata-rata F2 sampai F5 dengan =AVERAGE(F2:F5)', expectedValue: 263750, requiresFormula: true, formulaExample: '=AVERAGE(F2:F5)', points: 20 },
    ],
  },
  {
    id: 'case_2',
    number: 2,
    title: 'Rekonsiliasi Kas Loket Shift',
    subtitle: 'Bandingkan saldo sistem billing dengan uang fisik/mutasi dan tentukan status.',
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rowCount: 8,
    initialGrid: {
      A1: { raw: 'Kode', readOnly: true, bold: true, highlight: 'header', align: 'center' },
      B1: { raw: 'Metode Bayar', readOnly: true, bold: true, highlight: 'header', align: 'left' },
      C1: { raw: 'Saldo Sistem', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      D1: { raw: 'Fisik / Mutasi', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      E1: { raw: 'Selisih', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      F1: { raw: 'Status', readOnly: true, bold: true, highlight: 'header', align: 'center' },

      A2: { raw: 'M-01', readOnly: true, align: 'center' },
      B2: { raw: 'Tunai Loket', readOnly: true, align: 'left' },
      C2: { raw: '4250000', readOnly: true, format: 'currency', align: 'right' },
      D2: { raw: '4220000', readOnly: true, format: 'currency', align: 'right' },
      E2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F2: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      A3: { raw: 'M-02', readOnly: true, align: 'center' },
      B3: { raw: 'QRIS', readOnly: true, align: 'left' },
      C3: { raw: '1850000', readOnly: true, format: 'currency', align: 'right' },
      D3: { raw: '1850000', readOnly: true, format: 'currency', align: 'right' },
      E3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F3: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      A4: { raw: 'M-03', readOnly: true, align: 'center' },
      B4: { raw: 'EDC Debit', readOnly: true, align: 'left' },
      C4: { raw: '3100000', readOnly: true, format: 'currency', align: 'right' },
      D4: { raw: '3100000', readOnly: true, format: 'currency', align: 'right' },
      E4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F4: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      A5: { raw: 'M-04', readOnly: true, align: 'center' },
      B5: { raw: 'Transfer VA', readOnly: true, align: 'left' },
      C5: { raw: '2400000', readOnly: true, format: 'currency', align: 'right' },
      D5: { raw: '2400000', readOnly: true, format: 'currency', align: 'right' },
      E5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F5: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      B7: { raw: 'Total Keseluruhan', readOnly: true, bold: true, align: 'right' },
      C7: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },
      D7: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },
      E7: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },
    },
    tasks: [
      { caseId: 'case_2', cell: 'E2', label: 'Selisih Tunai', description: 'Hitung Fisik - Sistem (=D2-C2)', expectedValue: -30000, requiresFormula: true, formulaExample: '=D2-C2', points: 8 },
      { caseId: 'case_2', cell: 'E3', label: 'Selisih QRIS', description: 'Hitung Fisik - Sistem (=D3-C3)', expectedValue: 0, requiresFormula: true, formulaExample: '=D3-C3', points: 8 },
      { caseId: 'case_2', cell: 'E4', label: 'Selisih EDC', description: 'Hitung Fisik - Sistem (=D4-C4)', expectedValue: 0, requiresFormula: true, formulaExample: '=D4-C4', points: 8 },
      { caseId: 'case_2', cell: 'E5', label: 'Selisih Transfer', description: 'Hitung Fisik - Sistem (=D5-C5)', expectedValue: 0, requiresFormula: true, formulaExample: '=D5-C5', points: 8 },
      { caseId: 'case_2', cell: 'F2', label: 'Status Tunai', description: 'Gunakan IF: =IF(E2=0,"COCOK","SELISIH")', expectedValue: 'SELISIH', requiresFormula: true, formulaExample: '=IF(E2=0,"COCOK","SELISIH")', points: 10 },
      { caseId: 'case_2', cell: 'F3', label: 'Status QRIS', description: 'Gunakan IF untuk baris 3', expectedValue: 'COCOK', requiresFormula: true, formulaExample: '=IF(E3=0,"COCOK","SELISIH")', points: 10 },
      { caseId: 'case_2', cell: 'F4', label: 'Status EDC', description: 'Gunakan IF untuk baris 4', expectedValue: 'COCOK', requiresFormula: true, formulaExample: '=IF(E4=0,"COCOK","SELISIH")', points: 10 },
      { caseId: 'case_2', cell: 'F5', label: 'Status Transfer', description: 'Gunakan IF untuk baris 5', expectedValue: 'COCOK', requiresFormula: true, formulaExample: '=IF(E5=0,"COCOK","SELISIH")', points: 10 },
      { caseId: 'case_2', cell: 'C7', label: 'Total Saldo Sistem', description: 'Gunakan =SUM(C2:C5)', expectedValue: 11600000, requiresFormula: true, formulaExample: '=SUM(C2:C5)', points: 10 },
      { caseId: 'case_2', cell: 'D7', label: 'Total Fisik / Mutasi', description: 'Gunakan =SUM(D2:D5)', expectedValue: 11570000, requiresFormula: true, formulaExample: '=SUM(D2:D5)', points: 10 },
      { caseId: 'case_2', cell: 'E7', label: 'Total Selisih Shift', description: 'Hitung =D7-C7 atau =SUM(E2:E5)', expectedValue: -30000, requiresFormula: true, formulaExample: '=D7-C7', points: 8 },
    ],
  },
  {
    id: 'case_3',
    number: 3,
    title: 'Billing & Potongan Farmasi IGD',
    subtitle: 'Hitung subtotal obat, potongan paket 10%, dan total netto tagihan farmasi.',
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rowCount: 8,
    initialGrid: {
      A1: { raw: 'Item Obat / Alkes', readOnly: true, bold: true, highlight: 'header', align: 'left' },
      B1: { raw: 'Harga Satuan', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      C1: { raw: 'Qty', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      D1: { raw: 'Subtotal', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      E1: { raw: 'Potongan 10%', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      F1: { raw: 'Total Netto', readOnly: true, bold: true, highlight: 'header', align: 'right' },

      A2: { raw: 'Infus RL 500ml', readOnly: true, align: 'left' },
      B2: { raw: '25000', readOnly: true, format: 'currency', align: 'right' },
      C2: { raw: '12', readOnly: true, format: 'number', align: 'right' },
      D2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A3: { raw: 'Antibiotik Injeksi', readOnly: true, align: 'left' },
      B3: { raw: '85000', readOnly: true, format: 'currency', align: 'right' },
      C3: { raw: '6', readOnly: true, format: 'number', align: 'right' },
      D3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A4: { raw: 'Spuit & Kasa Steril', readOnly: true, align: 'left' },
      B4: { raw: '15000', readOnly: true, format: 'currency', align: 'right' },
      C4: { raw: '20', readOnly: true, format: 'number', align: 'right' },
      D4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A5: { raw: 'Vitamin & Suplemen', readOnly: true, align: 'left' },
      B5: { raw: '40000', readOnly: true, format: 'currency', align: 'right' },
      C5: { raw: '5', readOnly: true, format: 'number', align: 'right' },
      D5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      E7: { raw: 'Total Netto Farmasi', readOnly: true, bold: true, align: 'right' },
      F7: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },
    },
    tasks: [
      { caseId: 'case_3', cell: 'D2', label: 'Subtotal Infus', description: 'Harga × Qty (=B2*C2)', expectedValue: 300000, requiresFormula: true, formulaExample: '=B2*C2', points: 7 },
      { caseId: 'case_3', cell: 'E2', label: 'Potongan 10% Infus', description: 'Subtotal × 10% (=D2*0.1)', expectedValue: 30000, requiresFormula: true, formulaExample: '=D2*0.1', points: 7 },
      { caseId: 'case_3', cell: 'F2', label: 'Netto Infus', description: 'Subtotal - Potongan (=D2-E2)', expectedValue: 270000, requiresFormula: true, formulaExample: '=D2-E2', points: 8 },
      { caseId: 'case_3', cell: 'D3', label: 'Subtotal Antibiotik', description: 'Harga × Qty (=B3*C3)', expectedValue: 510000, requiresFormula: true, formulaExample: '=B3*C3', points: 7 },
      { caseId: 'case_3', cell: 'E3', label: 'Potongan Antibiotik', description: 'Subtotal × 10% (=D3*0.1)', expectedValue: 51000, requiresFormula: true, formulaExample: '=D3*0.1', points: 7 },
      { caseId: 'case_3', cell: 'F3', label: 'Netto Antibiotik', description: 'Subtotal - Potongan (=D3-E3)', expectedValue: 459000, requiresFormula: true, formulaExample: '=D3-E3', points: 8 },
      { caseId: 'case_3', cell: 'D4', label: 'Subtotal Spuit', description: 'Harga × Qty (=B4*C4)', expectedValue: 300000, requiresFormula: true, formulaExample: '=B4*C4', points: 7 },
      { caseId: 'case_3', cell: 'E4', label: 'Potongan Spuit', description: 'Subtotal × 10% (=D4*0.1)', expectedValue: 30000, requiresFormula: true, formulaExample: '=D4*0.1', points: 7 },
      { caseId: 'case_3', cell: 'F4', label: 'Netto Spuit', description: 'Subtotal - Potongan (=D4-E4)', expectedValue: 270000, requiresFormula: true, formulaExample: '=D4-E4', points: 8 },
      { caseId: 'case_3', cell: 'D5', label: 'Subtotal Vitamin', description: 'Harga × Qty (=B5*C5)', expectedValue: 200000, requiresFormula: true, formulaExample: '=B5*C5', points: 7 },
      { caseId: 'case_3', cell: 'E5', label: 'Potongan Vitamin', description: 'Subtotal × 10% (=D5*0.1)', expectedValue: 20000, requiresFormula: true, formulaExample: '=D5*0.1', points: 7 },
      { caseId: 'case_3', cell: 'F5', label: 'Netto Vitamin', description: 'Subtotal - Potongan (=D5-E5)', expectedValue: 180000, requiresFormula: true, formulaExample: '=D5-E5', points: 8 },
      { caseId: 'case_3', cell: 'F7', label: 'Total Netto Farmasi', description: 'Gunakan =SUM(F2:F5)', expectedValue: 1179000, requiresFormula: true, formulaExample: '=SUM(F2:F5)', points: 12 },
    ],
  },
  {
    id: 'case_4',
    number: 4,
    title: 'Kas Kecil (Petty Cash) Unit Keuangan',
    subtitle: 'Evaluasi selisih anggaran vs realisasi kas kecil dan cari pengeluaran tertinggi.',
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rowCount: 9,
    initialGrid: {
      A1: { raw: 'Tanggal', readOnly: true, bold: true, highlight: 'header', align: 'center' },
      B1: { raw: 'Keperluan Operasional', readOnly: true, bold: true, highlight: 'header', align: 'left' },
      C1: { raw: 'Anggaran', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      D1: { raw: 'Realisasi', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      E1: { raw: 'Sisa Anggaran', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      F1: { raw: 'Evaluasi', readOnly: true, bold: true, highlight: 'header', align: 'center' },

      A2: { raw: '01/12', readOnly: true, align: 'center' },
      B2: { raw: 'ATK & Kertas Struk', readOnly: true, align: 'left' },
      C2: { raw: '500000', readOnly: true, format: 'currency', align: 'right' },
      D2: { raw: '460000', readOnly: true, format: 'currency', align: 'right' },
      E2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F2: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      A3: { raw: '02/12', readOnly: true, align: 'center' },
      B3: { raw: 'Materai & Dokumen', readOnly: true, align: 'left' },
      C3: { raw: '300000', readOnly: true, format: 'currency', align: 'right' },
      D3: { raw: '300000', readOnly: true, format: 'currency', align: 'right' },
      E3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F3: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      A4: { raw: '03/12', readOnly: true, align: 'center' },
      B4: { raw: 'Transport Kurir Bank', readOnly: true, align: 'left' },
      C4: { raw: '250000', readOnly: true, format: 'currency', align: 'right' },
      D4: { raw: '285000', readOnly: true, format: 'currency', align: 'right' },
      E4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F4: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      A5: { raw: '04/12', readOnly: true, align: 'center' },
      B5: { raw: 'Konsumsi Rapat Shift', readOnly: true, align: 'left' },
      C5: { raw: '400000', readOnly: true, format: 'currency', align: 'right' },
      D5: { raw: '355000', readOnly: true, format: 'currency', align: 'right' },
      E5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      F5: { raw: '', readOnly: false, format: 'text', align: 'center', highlight: 'target' },

      C7: { raw: 'Total Realisasi', readOnly: true, bold: true, align: 'right' },
      D7: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },

      C8: { raw: 'Realisasi Tertinggi', readOnly: true, bold: true, align: 'right' },
      D8: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },
    },
    tasks: [
      { caseId: 'case_4', cell: 'E2', label: 'Sisa ATK', description: 'Anggaran - Realisasi (=C2-D2)', expectedValue: 40000, requiresFormula: true, formulaExample: '=C2-D2', points: 9 },
      { caseId: 'case_4', cell: 'E3', label: 'Sisa Materai', description: 'Anggaran - Realisasi (=C3-D3)', expectedValue: 0, requiresFormula: true, formulaExample: '=C3-D3', points: 9 },
      { caseId: 'case_4', cell: 'E4', label: 'Sisa Transport', description: 'Anggaran - Realisasi (=C4-D4)', expectedValue: -35000, requiresFormula: true, formulaExample: '=C4-D4', points: 9 },
      { caseId: 'case_4', cell: 'E5', label: 'Sisa Konsumsi', description: 'Anggaran - Realisasi (=C5-D5)', expectedValue: 45000, requiresFormula: true, formulaExample: '=C5-D5', points: 9 },
      { caseId: 'case_4', cell: 'F2', label: 'Evaluasi ATK', description: '=IF(E2>=0,"HEMAT","OVER")', expectedValue: 'HEMAT', requiresFormula: true, formulaExample: '=IF(E2>=0,"HEMAT","OVER")', points: 10 },
      { caseId: 'case_4', cell: 'F3', label: 'Evaluasi Materai', description: '=IF(E3>=0,"HEMAT","OVER")', expectedValue: 'HEMAT', requiresFormula: true, formulaExample: '=IF(E3>=0,"HEMAT","OVER")', points: 10 },
      { caseId: 'case_4', cell: 'F4', label: 'Evaluasi Transport', description: '=IF(E4>=0,"HEMAT","OVER")', expectedValue: 'OVER', requiresFormula: true, formulaExample: '=IF(E4>=0,"HEMAT","OVER")', points: 10 },
      { caseId: 'case_4', cell: 'F5', label: 'Evaluasi Konsumsi', description: '=IF(E5>=0,"HEMAT","OVER")', expectedValue: 'HEMAT', requiresFormula: true, formulaExample: '=IF(E5>=0,"HEMAT","OVER")', points: 10 },
      { caseId: 'case_4', cell: 'D7', label: 'Total Realisasi', description: 'Gunakan =SUM(D2:D5)', expectedValue: 1400000, requiresFormula: true, formulaExample: '=SUM(D2:D5)', points: 12 },
      { caseId: 'case_4', cell: 'D8', label: 'Realisasi Tertinggi', description: 'Gunakan =MAX(D2:D5)', expectedValue: 460000, requiresFormula: true, formulaExample: '=MAX(D2:D5)', points: 12 },
    ],
  },
  {
    id: 'case_5',
    number: 5,
    title: 'Jasa Pelayanan Medis & Pajak',
    subtitle: 'Hitung potongan BPJS 2%, PPh 5%, jasa bersih, total, dan nilai terendah.',
    columns: ['A', 'B', 'C', 'D', 'E'],
    rowCount: 9,
    initialGrid: {
      A1: { raw: 'Nama Tenaga Medis', readOnly: true, bold: true, highlight: 'header', align: 'left' },
      B1: { raw: 'Jasa Bruto', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      C1: { raw: 'Potongan 2%', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      D1: { raw: 'Pajak PPh 5%', readOnly: true, bold: true, highlight: 'header', align: 'right' },
      E1: { raw: 'Jasa Bersih', readOnly: true, bold: true, highlight: 'header', align: 'right' },

      A2: { raw: 'dr. Hendra, Sp.PD', readOnly: true, align: 'left' },
      B2: { raw: '8000000', readOnly: true, format: 'currency', align: 'right' },
      C2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      D2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E2: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A3: { raw: 'dr. Maya, Sp.A', readOnly: true, align: 'left' },
      B3: { raw: '6000000', readOnly: true, format: 'currency', align: 'right' },
      C3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      D3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E3: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A4: { raw: 'Bidan Rina', readOnly: true, align: 'left' },
      B4: { raw: '3000000', readOnly: true, format: 'currency', align: 'right' },
      C4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      D4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E4: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      A5: { raw: 'Perawat Budi', readOnly: true, align: 'left' },
      B5: { raw: '2500000', readOnly: true, format: 'currency', align: 'right' },
      C5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      D5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },
      E5: { raw: '', readOnly: false, format: 'currency', align: 'right', highlight: 'target' },

      D7: { raw: 'Total Jasa Bersih', readOnly: true, bold: true, align: 'right' },
      E7: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },

      D8: { raw: 'Jasa Terendah', readOnly: true, bold: true, align: 'right' },
      E8: { raw: '', readOnly: false, format: 'currency', align: 'right', bold: true, highlight: 'target' },
    },
    tasks: [
      { caseId: 'case_5', cell: 'C2', label: 'Potongan 2% dr. Hendra', description: '=B2*0.02', expectedValue: 160000, requiresFormula: true, formulaExample: '=B2*0.02', points: 6 },
      { caseId: 'case_5', cell: 'D2', label: 'PPh 5% dr. Hendra', description: '=B2*0.05', expectedValue: 400000, requiresFormula: true, formulaExample: '=B2*0.05', points: 6 },
      { caseId: 'case_5', cell: 'E2', label: 'Jasa Bersih dr. Hendra', description: '=B2-C2-D2', expectedValue: 7440000, requiresFormula: true, formulaExample: '=B2-C2-D2', points: 8 },
      { caseId: 'case_5', cell: 'C3', label: 'Potongan 2% dr. Maya', description: '=B3*0.02', expectedValue: 120000, requiresFormula: true, formulaExample: '=B3*0.02', points: 6 },
      { caseId: 'case_5', cell: 'D3', label: 'PPh 5% dr. Maya', description: '=B3*0.05', expectedValue: 300000, requiresFormula: true, formulaExample: '=B3*0.05', points: 6 },
      { caseId: 'case_5', cell: 'E3', label: 'Jasa Bersih dr. Maya', description: '=B3-C3-D3', expectedValue: 5580000, requiresFormula: true, formulaExample: '=B3-C3-D3', points: 8 },
      { caseId: 'case_5', cell: 'C4', label: 'Potongan 2% Bidan Rina', description: '=B4*0.02', expectedValue: 60000, requiresFormula: true, formulaExample: '=B4*0.02', points: 6 },
      { caseId: 'case_5', cell: 'D4', label: 'PPh 5% Bidan Rina', description: '=B4*0.05', expectedValue: 150000, requiresFormula: true, formulaExample: '=B4*0.05', points: 6 },
      { caseId: 'case_5', cell: 'E4', label: 'Jasa Bersih Bidan Rina', description: '=B4-C4-D4', expectedValue: 2790000, requiresFormula: true, formulaExample: '=B4-C4-D4', points: 8 },
      { caseId: 'case_5', cell: 'C5', label: 'Potongan 2% Perawat Budi', description: '=B5*0.02', expectedValue: 50000, requiresFormula: true, formulaExample: '=B5*0.02', points: 6 },
      { caseId: 'case_5', cell: 'D5', label: 'PPh 5% Perawat Budi', description: '=B5*0.05', expectedValue: 125000, requiresFormula: true, formulaExample: '=B5*0.05', points: 6 },
      { caseId: 'case_5', cell: 'E5', label: 'Jasa Bersih Perawat Budi', description: '=B5-C5-D5', expectedValue: 2325000, requiresFormula: true, formulaExample: '=B5-C5-D5', points: 8 },
      { caseId: 'case_5', cell: 'E7', label: 'Total Jasa Bersih', description: 'Gunakan =SUM(E2:E5)', expectedValue: 18135000, requiresFormula: true, formulaExample: '=SUM(E2:E5)', points: 10 },
      { caseId: 'case_5', cell: 'E8', label: 'Jasa Terendah', description: 'Gunakan =MIN(E2:E5)', expectedValue: 2325000, requiresFormula: true, formulaExample: '=MIN(E2:E5)', points: 10 },
    ],
  },
];

function colToIndex(col: string): number {
  let idx = 0;
  for (let i = 0; i < col.length; i++) {
    idx = idx * 26 + (col.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function indexToCol(idx: number): string {
  let n = idx + 1;
  let col = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

export function expandRange(startRef: string, endRef: string): string[] {
  const m1 = /^([A-Z]+)(\d+)$/i.exec(startRef.trim());
  const m2 = /^([A-Z]+)(\d+)$/i.exec(endRef.trim());
  if (!m1 || !m2) return [];
  const c1 = colToIndex(m1[1].toUpperCase());
  const r1 = parseInt(m1[2], 10);
  const c2 = colToIndex(m2[1].toUpperCase());
  const r2 = parseInt(m2[2], 10);
  const minC = Math.min(c1, c2);
  const maxC = Math.max(c1, c2);
  const minR = Math.min(r1, r2);
  const maxR = Math.max(r1, r2);
  const refs: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      refs.push(`${indexToCol(c)}${r}`);
    }
  }
  return refs;
}

function splitTopLevelArgs(argsStr: string): string[] {
  const args: string[] = [];
  let current = '';
  let depth = 0;
  let inQuotes = false;
  for (let i = 0; i < argsStr.length; i++) {
    const ch = argsStr[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
    } else if (!inQuotes && ch === '(') {
      depth++;
      current += ch;
    } else if (!inQuotes && ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (!inQuotes && depth === 0 && (ch === ',' || ch === ';')) {
      args.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0 || argsStr.trim().length > 0) {
    args.push(current.trim());
  }
  return args;
}

function toNumeric(val: string | number | null): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (val === null || val === '') return 0;
  const cleaned = val.replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function evaluateArithmeticExpression(expr: string): number | string {
  const trimmed = expr.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return trimmed.slice(1, -1);
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }

  const tokens: string[] = [];
  let i = 0;
  while (i < trimmed.length) {
    const ch = trimmed[i];
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      while (i < trimmed.length && ((trimmed[i] >= '0' && trimmed[i] <= '9') || trimmed[i] === '.')) {
        numStr += trimmed[i];
        i++;
      }
      tokens.push(numStr);
      continue;
    }
    return '#VALUE!';
  }

  let pos = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('#DIV/0!');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number {
    if (pos >= tokens.length) throw new Error('#ERROR!');
    const tok = tokens[pos];
    if (tok === '+') {
      pos++;
      return parseFactor();
    }
    if (tok === '-') {
      pos++;
      return -parseFactor();
    }
    if (tok === '(') {
      pos++;
      const val = parseExpression();
      if (tokens[pos] !== ')') throw new Error('#ERROR!');
      pos++;
      return val;
    }
    const n = Number(tok);
    if (Number.isNaN(n)) throw new Error('#VALUE!');
    pos++;
    return n;
  }

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) {
      return '#ERROR!';
    }
    return Math.round(result * 100) / 100;
  } catch (err: unknown) {
    return err instanceof Error && err.message.startsWith('#') ? err.message : '#ERROR!';
  }
}

export function evaluateExcelCell(
  cellRef: string,
  cellMap: Record<string, string>,
  initialGrid: Record<string, ExcelCellTemplate> = {},
  visited: Set<string> = new Set()
): string | number | null {
  const key = cellRef.toUpperCase();
  if (visited.has(key)) return '#CIRC!';

  const raw = cellMap[key] ?? initialGrid[key]?.raw ?? '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (!trimmed.startsWith('=')) {
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return Number(trimmed);
    }
    return trimmed;
  }

  const nextVisited = new Set(visited);
  nextVisited.add(key);

  const formulaBody = trimmed.slice(1).trim();

  const evalInner = (expr: string): string | number | null => {
    let working = expr.trim();

    const ifMatch = /^IF\s*\(([\s\S]*)\)$/i.exec(working);
    if (ifMatch) {
      const parts = splitTopLevelArgs(ifMatch[1]);
      if (parts.length < 2) return '#ERROR!';
      const condRaw = parts[0];
      const condMatch = /^(.+?)(>=|<=|<>|!=|==|=|>|<)(.+)$/.exec(condRaw);
      if (!condMatch) return '#ERROR!';
      const leftVal = evalInner(condMatch[1]);
      const op = condMatch[2];
      const rightVal = evalInner(condMatch[3]);

      const leftNum = typeof leftVal === 'number' ? leftVal : Number(leftVal);
      const rightNum = typeof rightVal === 'number' ? rightVal : Number(rightVal);
      const bothNumeric =
        !Number.isNaN(leftNum) &&
        !Number.isNaN(rightNum) &&
        leftVal !== '' &&
        rightVal !== '';

      let passed = false;
      const a = bothNumeric ? leftNum : String(leftVal ?? '').trim().toUpperCase();
      const b = bothNumeric ? rightNum : String(rightVal ?? '').trim().toUpperCase();

      if (op === '=' || op === '==') passed = a === b;
      else if (op === '!=' || op === '<>') passed = a !== b;
      else if (op === '>') passed = a > b;
      else if (op === '<') passed = a < b;
      else if (op === '>=') passed = a >= b;
      else if (op === '<=') passed = a <= b;

      const branch = passed ? parts[1] : (parts[2] ?? '""');
      return evalInner(branch);
    }

    if (working.startsWith('"') && working.endsWith('"') && working.length >= 2) {
      return working.slice(1, -1);
    }

    let safety = 0;
    while (/\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT|COUNTA|ROUND)\s*\(([^()]*)\)/i.test(working) && safety < 15) {
      safety++;
      working = working.replace(
        /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT|COUNTA|ROUND)\s*\(([^()]*)\)/gi,
        (_full, fnName: string, argsRaw: string) => {
          const fn = fnName.toUpperCase();
          const args = splitTopLevelArgs(argsRaw);
          const numericValues: number[] = [];
          let nonEmptyCount = 0;

          for (const arg of args) {
            if (!arg) continue;
            const rangeMatch = /^([A-Z]+\d+)\s*:\s*([A-Z]+\d+)$/i.exec(arg);
            if (rangeMatch) {
              const refs = expandRange(rangeMatch[1], rangeMatch[2]);
              for (const r of refs) {
                const v = evaluateExcelCell(r, cellMap, initialGrid, nextVisited);
                if (typeof v === 'string' && v.startsWith('#')) return v;
                if (v !== '' && v !== null) {
                  nonEmptyCount++;
                  if (typeof v === 'number') numericValues.push(v);
                  else if (!Number.isNaN(Number(v))) numericValues.push(Number(v));
                }
              }
            } else {
              const v = evalInner(arg);
              if (typeof v === 'string' && v.startsWith('#')) return v;
              if (v !== '' && v !== null) {
                nonEmptyCount++;
                if (typeof v === 'number') numericValues.push(v);
                else if (!Number.isNaN(Number(v))) numericValues.push(Number(v));
              }
            }
          }

          if (fn === 'SUM') {
            return String(numericValues.reduce((acc, n) => acc + n, 0));
          }
          if (fn === 'AVERAGE' || fn === 'AVG') {
            if (numericValues.length === 0) return '#DIV/0!';
            const avg = numericValues.reduce((acc, n) => acc + n, 0) / numericValues.length;
            return String(Math.round(avg * 100) / 100);
          }
          if (fn === 'MIN') {
            return String(numericValues.length ? Math.min(...numericValues) : 0);
          }
          if (fn === 'MAX') {
            return String(numericValues.length ? Math.max(...numericValues) : 0);
          }
          if (fn === 'COUNT') {
            return String(numericValues.length);
          }
          if (fn === 'COUNTA') {
            return String(nonEmptyCount);
          }
          if (fn === 'ROUND') {
            const val = numericValues[0] ?? 0;
            const digits = numericValues[1] ?? 0;
            const factor = Math.pow(10, digits);
            return String(Math.round(val * factor) / factor);
          }
          return '0';
        }
      );
    }

    if (working.includes('#DIV/0!')) return '#DIV/0!';
    if (working.includes('#CIRC!')) return '#CIRC!';

    let hasError: string | null = null;
    working = working.replace(/\b([A-Z]{1,2}\d{1,2})\b/gi, (match) => {
      const refVal = evaluateExcelCell(match.toUpperCase(), cellMap, initialGrid, nextVisited);
      if (typeof refVal === 'string' && refVal.startsWith('#')) {
        hasError = refVal;
        return '0';
      }
      if (typeof refVal === 'number') return String(refVal);
      if (refVal === '' || refVal === null) return '0';
      return `"${refVal}"`;
    });

    if (hasError) return hasError;

    if (working.startsWith('"') && working.endsWith('"') && !working.slice(1, -1).includes('"')) {
      return working.slice(1, -1);
    }

    return evaluateArithmeticExpression(working);
  };

  return evalInner(formulaBody);
}

export function formatExcelDisplayValue(
  val: string | number | null,
  format?: 'currency' | 'number' | 'text'
): string {
  if (val === null || val === '') return '';
  if (typeof val === 'string' && val.startsWith('#')) return val;

  if (format === 'currency') {
    const num = typeof val === 'number' ? val : Number(val);
    if (!Number.isNaN(num)) {
      const prefix = num < 0 ? '-Rp' : 'Rp';
      return `${prefix}${Math.abs(Math.round(num)).toLocaleString('id-ID')}`;
    }
  }
  if (format === 'number') {
    const num = typeof val === 'number' ? val : Number(val);
    if (!Number.isNaN(num)) {
      return num.toLocaleString('id-ID');
    }
  }
  return String(val);
}

export function mergeCaseCellMap(
  studyCase: ExcelStudyCase,
  candidateCells: Record<string, string>
): Record<string, string> {
  const mergedMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(studyCase.initialGrid)) {
    mergedMap[k] = v.raw;
  }
  for (const [k, v] of Object.entries(candidateCells)) {
    const upper = k.toUpperCase();
    if (!studyCase.initialGrid[upper]?.readOnly) {
      mergedMap[upper] = v ?? '';
    }
  }
  return mergedMap;
}

export function evaluateAllExcelStudyCases(
  excelCellsByCase: Record<string, Record<string, string>>
): {
  evaluations: ExcelCellEvaluation[];
  caseScores: Record<string, number>;
  score: number;
} {
  const evaluations: ExcelCellEvaluation[] = [];
  const caseScores: Record<string, number> = {};

  let overallEarned = 0;
  let overallMax = 0;

  for (const studyCase of EXCEL_STUDY_CASES) {
    const candidateCells = excelCellsByCase[studyCase.id] ?? {};
    const mergedMap = mergeCaseCellMap(studyCase, candidateCells);

    let caseEarned = 0;
    let caseMax = 0;

    for (const spec of studyCase.tasks) {
      caseMax += spec.points;
      overallMax += spec.points;

      const rawFormula = (mergedMap[spec.cell] ?? '').trim();
      const usedFormula = rawFormula.startsWith('=');
      const computedValue = evaluateExcelCell(spec.cell, mergedMap, studyCase.initialGrid);

      let valueMatches = false;
      if (typeof spec.expectedValue === 'number') {
        const numVal =
          typeof computedValue === 'number'
            ? computedValue
            : computedValue !== '' && computedValue !== null
              ? Number(computedValue)
              : Number.NaN;
        valueMatches = !Number.isNaN(numVal) && Math.abs(numVal - spec.expectedValue) < 0.01;
      } else {
        const strVal = String(computedValue ?? '').trim().toUpperCase();
        valueMatches = strVal === String(spec.expectedValue).toUpperCase();
      }

      let pointsEarned = 0;
      let isCorrect = false;
      if (valueMatches && (!spec.requiresFormula || usedFormula)) {
        pointsEarned = spec.points;
        isCorrect = true;
      } else if (valueMatches && spec.requiresFormula && !usedFormula) {
        pointsEarned = Math.round(spec.points * 0.4);
        isCorrect = false;
      } else {
        const numComputed = toNumeric(computedValue);
        if (typeof spec.expectedValue === 'number' && numComputed === spec.expectedValue && usedFormula) {
          pointsEarned = spec.points;
          isCorrect = true;
        }
      }

      caseEarned += pointsEarned;
      overallEarned += pointsEarned;

      evaluations.push({
        caseId: studyCase.id,
        caseTitle: studyCase.title,
        cell: spec.cell,
        label: spec.label,
        rawFormula,
        computedValue,
        expectedValue: spec.expectedValue,
        usedFormula,
        isCorrect,
        pointsEarned,
        maxPoints: spec.points,
      });
    }

    caseScores[studyCase.id] = caseMax > 0 ? Math.round((caseEarned / caseMax) * 100) : 0;
  }

  const score = overallMax > 0 ? Math.round((overallEarned / overallMax) * 100) : 0;
  return { evaluations, caseScores, score };
}
