import type { EssayPrompt, ShortAnswerPrompt } from '../types/recruitment.ts';

export const EXAM_DURATION_SECONDS = 45 * 60;

export const SHORT_ANSWER_PROMPTS: ShortAnswerPrompt[] = [
  {
    id: 'isian_1',
    title: 'Penanganan Selisih Kas Tutup Shift',
    scenario:
      'Saat melakukan hitung fisik uang laci kasir di akhir shift sore RSU Trimedika Ketapang, ditemukan selisih kurang sebesar Rp50.000 dibanding laporan sistem billing. Apa langkah prosedural pertama yang harus Anda lakukan?',
    placeholder: 'Tuliskan tindakan prosedural Anda secara singkat dan jelas...',
    trait: 'Integritas & Akuntabilitas',
    keywords: ['lapor', 'cek', 'ulang', 'nota', 'struk', 'berita', 'acara', 'atasan', 'keuangan', 'jujur', 'sop'],
  },
  {
    id: 'isian_2',
    title: 'Menghadapi Antrean Padat & Pasien Komplain',
    scenario:
      'Antrean kasir rawat jalan sedang sangat padat dan seorang keluarga pasien memprotes dengan nada tinggi karena merasa proses verifikasi tagihan terlalu lama. Bagaimana cara Anda merespons situasi tersebut?',
    placeholder: 'Jelaskan sikap dan langkah komunikasi Anda...',
    trait: 'Pelayanan & Pengendalian Emosi',
    keywords: ['tenang', 'maaf', 'sopan', 'jelaskan', 'senyum', 'bantu', 'verifikasi', 'cepat', 'empati', 'ramah'],
  },
  {
    id: 'isian_3',
    title: 'Kepatuhan Kuitansi & Permintaan Tidak Resmi',
    scenario:
      'Seorang rekan atau pihak keluarga pasien meminta kuitansi pembayaran dicetak dengan nominal lebih tinggi dari biaya sebenarnya untuk keperluan klaim pribadi. Bagaimana sikap Anda?',
    placeholder: 'Tuliskan keputusan dan alasan Anda...',
    trait: 'Kejujuran & Kepatuhan SOP',
    keywords: ['tolak', 'tidak', 'sesuai', 'sop', 'jujur', 'sistem', 'asli', 'aturan', 'lapor', 'integritas'],
  },
];

export const ESSAY_PROMPTS: EssayPrompt[] = [
  {
    id: 'essay_1',
    title: 'Menjaga Integritas Dana Rumah Sakit',
    prompt:
      'Sebagai Staff Keuangan / Kasir di RSU Trimedika Ketapang yang mengelola transaksi tunai maupun non-tunai pasien setiap hari, bagaimana Anda menjaga kejujuran dan akuntabilitas dana rumah sakit ketika tidak ada pengawasan langsung?',
    minWords: 35,
    trait: 'Integritas',
    rubricKeywords: ['jujur', 'amanah', 'sop', 'catat', 'bukti', 'transparan', 'rekon', 'audit', 'disiplin', 'tanggung'],
  },
  {
    id: 'essay_2',
    title: 'Ketahanan Tekanan Kerja Shift & Pelayanan Pasien',
    prompt:
      'Pekerjaan kasir rumah sakit menuntut ketelitian tinggi saat menghadapi antrean pasien IGD/rawat jalan, sistem shift, dan kondisi keluarga pasien yang sedang cemas. Ceritakan cara Anda menjaga fokus, ketenangan, dan empati pelayanan di bawah tekanan.',
    minWords: 35,
    trait: 'Ketahanan Stres & Empati',
    rubricKeywords: ['fokus', 'tenang', 'teliti', 'empati', 'pasien', 'shift', 'prioritas', 'sabar', 'cepat', 'akurat'],
  },
  {
    id: 'essay_3',
    title: 'Ketelitian Administrasi & Koordinasi Antar-Unit',
    prompt:
      'Sering kali transaksi kasir berkaitan erat dengan unit farmasi, IGD, laboratorium, dan bagian keuangan pusat. Jelaskan metode Anda meminimalkan kesalahan input nominal, metode bayar (tunai/EDC/QRIS), dan pelaporan ke bagian keuangan.',
    minWords: 35,
    trait: 'Ketelitian & Kerja Sama',
    rubricKeywords: ['cek', 'cocok', 'edc', 'qris', 'koordinasi', 'farmasi', 'keuangan', 'laporan', 'teliti', 'ulang'],
  },
];
