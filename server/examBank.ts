import { ESSAY_PROMPTS, SHORT_ANSWER_PROMPTS } from '../src/data/examPrompts.ts';
import { evaluateAllExcelStudyCases } from '../src/lib/excelEngine.ts';
import type {
  McqQuestionClient,
  McqQuestionServer,
  PersonalitySummary,
  RecommendationStatus,
  ValidationStatus,
} from '../src/types/recruitment.ts';

export const MCQ_BANK: McqQuestionServer[] = [
  // 1-6: Berhitung & Kembalian
  {
    id: 1,
    category: 'Berhitung & Kembalian',
    question:
      'Seorang pelanggan berbelanja senilai Rp134.500 dan membayar dengan uang tunai pecahan Rp100.000 dan Rp50.000. Berapakah kembalian yang tepat?',
    options: ['Rp14.500', 'Rp15.500', 'Rp16.500', 'Rp25.500'],
    correctIndex: 1,
    explanation: 'Total pembayaran Rp150.000 dikurangi Rp134.500 sama dengan Rp15.500.',
  },
  {
    id: 2,
    category: 'Berhitung & Kembalian',
    question:
      'Pelanggan membeli 3 botol sirup @ Rp24.000 dan 2 bungkus kopi @ Rp18.500, lalu mendapat diskon member 10% dari total belanja. Berapa jumlah yang harus dibayar?',
    options: ['Rp98.100', 'Rp99.000', 'Rp100.100', 'Rp109.000'],
    correctIndex: 0,
    explanation: '(3×24.000)+(2×18.500) = 72.000+37.000 = 109.000. Diskon 10% = 10.900, sehingga bayar Rp98.100.',
  },
  {
    id: 3,
    category: 'Berhitung & Kembalian',
    question:
      'Total belanja sebelum pajak adalah Rp200.000 dan dikenakan PPN 11%. Berapa total akhir yang tertera di struk?',
    options: ['Rp211.000', 'Rp220.000', 'Rp222.000', 'Rp224.000'],
    correctIndex: 2,
    explanation: 'PPN 11% dari Rp200.000 adalah Rp22.000, total akhir Rp222.000.',
  },
  {
    id: 4,
    category: 'Berhitung & Kembalian',
    question:
      'Total tagihan adalah Rp485.000. Pelanggan membayar Rp300.000 via QRIS dan sisanya dengan uang tunai Rp200.000. Berapa kembalian tunainya?',
    options: ['Rp10.000', 'Rp15.000', 'Rp20.000', 'Rp25.000'],
    correctIndex: 1,
    explanation: 'Sisa tagihan setelah QRIS adalah Rp185.000. Dibayar Rp200.000 tunai sehingga kembali Rp15.000.',
  },
  {
    id: 5,
    category: 'Berhitung & Kembalian',
    question:
      'Terdapat promo "Beli 2 Gratis 1" untuk snack seharga Rp15.000/pcs. Jika pelanggan mengambil 6 pcs, berapa total yang harus dibayar?',
    options: ['Rp45.000', 'Rp60.000', 'Rp75.000', 'Rp90.000'],
    correctIndex: 1,
    explanation: 'Dari 6 pcs, 4 pcs berbayar dan 2 pcs gratis. 4 × Rp15.000 = Rp60.000.',
  },
  {
    id: 6,
    category: 'Berhitung & Kembalian',
    question:
      'Sebuah produk berharga Rp80.000 mendapat potongan 25%. Jika pelanggan membayar dengan Rp100.000, berapa kembaliannya?',
    options: ['Rp20.000', 'Rp35.000', 'Rp40.000', 'Rp45.000'],
    correctIndex: 2,
    explanation: 'Diskon 25% = Rp20.000, harga setelah diskon = Rp60.000. Kembalian dari Rp100.000 adalah Rp40.000.',
  },

  // 7-12: POS, EDC & QRIS
  {
    id: 7,
    category: 'POS, EDC & QRIS',
    question:
      'Saat transaksi dengan QRIS, pelanggan menunjukkan layar ponsel bahwa saldo sudah terpotong, tetapi di mesin POS kasir statusnya belum berubah menjadi "Lunas". Apa langkah yang benar?',
    options: [
      'Langsung serahkan barang karena pelanggan sudah menunjukkan layar HP',
      'Cek mutasi masuk/notifikasi resmi di perangkat toko atau mesin EDC sebelum menyerahkan barang',
      'Minta pelanggan membayar tunai dua kali tanpa bukti',
      'Matikan mesin kasir lalu nyalakan ulang',
    ],
    correctIndex: 1,
    explanation: 'Verifikasi wajib dilakukan melalui notifikasi/mutasi resmi merchant toko atau struk EDC, bukan sekadar tampilan HP pelanggan.',
  },
  {
    id: 8,
    category: 'POS, EDC & QRIS',
    question:
      'Apa fungsi utama tombol "Settlement" pada mesin EDC di akhir shift kasir?',
    options: [
      'Menghapus seluruh transaksi harian',
      'Mengirim dan mencocokkan total batch transaksi kartu/QRIS ke bank agar dana cair ke rekening toko',
      'Mengubah harga produk secara otomatis',
      'Membatalkan transaksi pelanggan minggu lalu',
    ],
    correctIndex: 1,
    explanation: 'Settlement menutup batch EDC dan mengirimkan rekap transaksi harian ke bank acquirer.',
  },
  {
    id: 9,
    category: 'POS, EDC & QRIS',
    question:
      'Jika kasir salah memasukkan item dan transaksi sudah terlanjur selesai tercetak struk, prosedur pembatalan transaksi di hari yang sama sebelum settlement disebut:',
    options: ['Void', 'Refund lintas bulan', 'Stock Opname', 'Mark-up'],
    correctIndex: 0,
    explanation: 'Void digunakan untuk membatalkan transaksi yang salah sebelum proses settlement akhir hari.',
  },
  {
    id: 10,
    category: 'POS, EDC & QRIS',
    question:
      'Saat memverifikasi keaslian uang kertas Rupiah secara cepat tanpa lampu UV, metode standar Bank Indonesia yang wajib diterapkan kasir adalah:',
    options: ['3M (Melihat, Menimbang, Melipat)', '3D (Dilihat, Diraba, Diterawang)', '2P (Potong, Periksa)', '1S (Scan barcode uang)'],
    correctIndex: 1,
    explanation: 'Bank Indonesia menetapkan metode 3D: Dilihat, Diraba, dan Diterawang untuk mengenali keaslian uang Rupiah.',
  },
  {
    id: 11,
    category: 'POS, EDC & QRIS',
    question:
      'Ketika barcode produk gagal terbaca oleh scanner kasir akibat label terlipat, langkah paling akurat adalah:',
    options: [
      'Menebak harga barang serupa',
      'Mengetik manual nomor kode barcode/SKU di sistem POS atau mencocokkan dengan daftar SKU resmi',
      'Memberikan barang secara gratis',
      'Mengganti dengan barcode produk lain yang lebih murah',
    ],
    correctIndex: 1,
    explanation: 'Input manual nomor SKU/barcode yang tertera di kemasan menjaga akurasi harga dan pemotongan stok.',
  },
  {
    id: 12,
    category: 'POS, EDC & QRIS',
    question:
      'Mengapa kasir harus selalu memastikan kertas thermal struk terpasang dengan benar dan mencetak struk untuk setiap transaksi?',
    options: [
      'Hanya untuk menghabiskan stok kertas toko',
      'Sebagai bukti sah transaksi bagi pelanggan, kontrol audit internal, dan syarat retur barang',
      'Agar mesin kasir tidak cepat panas',
      'Supaya antrean menjadi lebih lama',
    ],
    correctIndex: 1,
    explanation: 'Struk resmi adalah bukti transaksi sah untuk pelanggan sekaligus jejak audit sistem POS.',
  },

  // 13-18: Pelayanan Pelanggan
  {
    id: 13,
    category: 'Pelayanan Pelanggan',
    question:
      'Sikap awal yang paling tepat saat pelanggan baru tiba di meja kasir adalah:',
    options: [
      'Menunggu pelanggan berbicara lebih dulu sambil melihat ponsel',
      'Melakukan kontak mata, tersenyum, dan menyapa ramah dengan salam standar toko',
      'Langsung meminta uang tanpa menyapa',
      'Menyuruh pelanggan antre di belakang meski kasir kosong',
    ],
    correctIndex: 1,
    explanation: 'Prinsip 5S (Senyum, Salam, Sapa, Sopan, Santun) membangun kesan profesional sejak detik pertama.',
  },
  {
    id: 14,
    category: 'Pelayanan Pelanggan',
    question:
      'Pelanggan marah karena harga di rak berbeda dengan harga di sistem kasir. Bagaimana respons kasir yang profesional?',
    options: [
      'Menyalahkan pelanggan karena salah baca label',
      'Tetap tenang, meminta maaf atas ketidaknyamanan, lalu segera memverifikasi label rak bersama pramuniaga/supervisor sesuai SOP',
      'Membalas dengan nada tinggi agar pelanggan diam',
      'Menutup loket kasir dan pergi',
    ],
    correctIndex: 1,
    explanation: 'Kasir harus meredam emosi dengan empati, memverifikasi fakta di rak, dan melibatkan supervisor sesuai kebijakan toko.',
  },
  {
    id: 15,
    category: 'Pelayanan Pelanggan',
    question:
      'Saat menerima uang tunai dari pelanggan dan menyerahkan kembalian, kebiasaan terbaik kasir adalah:',
    options: [
      'Langsung memasukkan uang ke laci tanpa menyebut nominalnya',
      'Menyebutkan nominal uang diterima dan menghitung/menyebutkan kembalian di hadapan pelanggan',
      'Meletakkan uang kembalian di lantai',
      'Menggabungkan uang pribadi ke laci kasir',
    ],
    correctIndex: 1,
    explanation: 'Konfirmasi verbal nominal diterima dan kembalian mencegah sengketa serta kesalahan hitung.',
  },
  {
    id: 16,
    category: 'Pelayanan Pelanggan',
    question:
      'Dalam mengemas belanjaan pelanggan ke dalam tas belanja, aturan keamanan & kualitas layanan yang benar adalah:',
    options: [
      'Mencampur cairan pembersih/kimia dengan makanan segar dalam satu kantong rapat',
      'Memisahkan barang berat di dasar, makanan/produk sensitif di atas, serta memisahkan bahan kimia rumah tangga',
      'Memasukkan telur di paling bawah agar tertindih botol',
      'Membiarkan pelanggan mengemas sendiri tanpa menawarkan bantuan',
    ],
    correctIndex: 1,
    explanation: 'Pemisahan kategori produk mencegah kontaminasi kimia dan kerusakan barang rapuh seperti telur atau roti.',
  },
  {
    id: 17,
    category: 'Pelayanan Pelanggan',
    question:
      'Apa yang dimaksud dengan teknik "cross-selling" atau penawaran tambahan yang etis oleh kasir?',
    options: [
      'Memaksa pelanggan membeli barang yang tidak dibutuhkan',
      'Menginformasikan promo relevan secara sopan di akhir transaksi (misal tebus murah atau produk pelengkap)',
      'Menambahkan barang ke struk tanpa sepengetahuan pelanggan',
      'Menolak melayani pelanggan yang tidak membeli promo',
    ],
    correctIndex: 1,
    explanation: 'Penawaran promo yang relevan dan sopan meningkatkan nilai transaksi tanpa memaksa pelanggan.',
  },
  {
    id: 18,
    category: 'Pelayanan Pelanggan',
    question:
      'Saat pelanggan lansia atau disabilitas berada di antrean belakang ketika kondisi ramai, sikap terbaik adalah:',
    options: [
      'Mengabaikannya sesuai urutan semata',
      'Mengupayakan jalur prioritas atau koordinasi dengan rekan tim untuk mempercepat pelayanannya secara sopan',
      'Memintanya datang besok pagi',
      'Menertawakan kecepatannya menyiapkan uang',
    ],
    correctIndex: 1,
    explanation: 'Pelayanan inklusif dan empati menjaga kepuasan seluruh segmen pelanggan.',
  },

  // 19-24: SOP & Kejujuran Kas
  {
    id: 19,
    category: 'SOP & Kejujuran Kas',
    question:
      'Saat menghitung uang laci di akhir shift, ternyata jumlah uang fisik LEBIH Rp25.000 dari laporan POS. Apa tindakan yang wajib dilakukan?',
    options: [
      'Mengambil kelebihan Rp25.000 karena dianggap bonus pribadi',
      'Mencatat dan melaporkan seluruh kelebihan kas tersebut ke supervisor/admin keuangan sesuai SOP',
      'Menyembunyikannya di saku untuk cadangan jika besok kurang',
      'Membagikannya kepada teman satu shift',
    ],
    correctIndex: 1,
    explanation: 'Baik selisih kurang maupun selisih lebih wajib dilaporkan transparan untuk audit transaksi.',
  },
  {
    id: 20,
    category: 'SOP & Kejujuran Kas',
    question:
      'Mengapa kasir dilarang keras meminjamkan atau mengambil uang dari laci kasir untuk keperluan pribadi meski berjanji mengembalikannya sore hari?',
    options: [
      'Karena uang laci adalah aset perusahaan yang diaudit ketat dan tindakan tersebut melanggar integritas (fraud)',
      'Karena laci kasir sulit dibuka',
      'Hanya dilarang jika ketahuan CCTV',
      'Boleh saja jika nominalnya di bawah Rp50.000',
    ],
    correctIndex: 0,
    explanation: 'Penggunaan dana kas perusahaan untuk keperluan pribadi merupakan pelanggaran berat SOP dan integritas.',
  },
  {
    id: 21,
    category: 'SOP & Kejujuran Kas',
    question:
      'Apa tujuan prosedur "Cash Drop" (penyetoran sebagian uang tunai ke brankas di tengah shift)?',
    options: [
      'Mengurangi risiko kerugian besar jika terjadi perampokan dan menjaga batas aman uang di laci kasir',
      'Membuat kasir tidak memiliki uang kembalian',
      'Menghilangkan catatan penjualan shift pagi',
      'Menghindari pembayaran pajak',
    ],
    correctIndex: 0,
    explanation: 'Cash drop membatasi jumlah uang tunai di laci agar aman dari risiko kehilangan atau pencurian.',
  },
  {
    id: 22,
    category: 'SOP & Kejujuran Kas',
    question:
      'Saat serah terima shift dengan kasir berikutnya, apa yang wajib dilakukan bersama?',
    options: [
      'Langsung pulang tanpa menghitung modal awal',
      'Menghitung bersama modal awal laci, memeriksa struk settlement/EDC, dan menandatangani berita acara serah terima',
      'Menggunakan akun login kasir sebelumnya terus-menerus',
      'Membiarkan laci kasir terbuka tanpa pengawasan',
    ],
    correctIndex: 1,
    explanation: 'Serah terima yang terdokumentasi dan pergantian akun POS menjaga akuntabilitas masing-masing kasir.',
  },
  {
    id: 23,
    category: 'SOP & Kejujuran Kas',
    question:
      'Jika Anda harus meninggalkan meja kasir sebentar ke toilet saat toko buka, apa prosedur keamanan yang benar?',
    options: [
      'Mengunci layar POS (logout/lock), mengunci laci kasir, dan berkoordinasi dengan kasir/supervisor pengganti',
      'Membiarkan laci terbuka agar cepat kembali',
      'Meminta pelanggan menjaga laci kasir',
      'Menuliskan PIN akun POS di kertas tempel layar',
    ],
    correctIndex: 0,
    explanation: 'Akun POS dan laci uang tidak boleh ditinggalkan terbuka tanpa pengawasan.',
  },
  {
    id: 24,
    category: 'SOP & Kejujuran Kas',
    question:
      'Rekan kerja meminta Anda meminjamkan password/PIN otorisasi void milik supervisor yang kebetulan Anda ketahui. Apa sikap Anda?',
    options: [
      'Memberikannya karena sesama rekan kerja harus saling membantu',
      'Menolak dengan tegas karena PIN/otorisasi bersifat rahasia dan hanya boleh digunakan oleh pejabat berwenang',
      'Menuliskannya di grup chat toko',
      'Memakainya hanya saat jam sepi',
    ],
    correctIndex: 1,
    explanation: 'Kerahasiaan kredensial dan otorisasi supervisor mencegah penyalahgunaan transaksi void/retur.',
  },

  // 25-30: Ketelitian & Logika Kerja
  {
    id: 25,
    category: 'Ketelitian & Logika',
    question:
      'Pelanggan membawa 2 botol produk dengan merek dan ukuran sama, tetapi salah satu tutup kemasannya tampak sudah terbuka/rusak segelnya. Apa yang harus kasir lakukan?',
    options: [
      'Tetap memindai tanpa memberi tahu pelanggan',
      'Menginformasikan dengan sopan dan membantu menukarkan ke produk yang masih tersegel baik',
      'Menambah harga produk yang rusak',
      'Memarahi pelanggan karena memilih produk rusak',
    ],
    correctIndex: 1,
    explanation: 'Memastikan kondisi fisik dan segel produk melindungi pelanggan dari kerugian dan mencegah keluhan retur.',
  },
  {
    id: 26,
    category: 'Ketelitian & Logika',
    question:
      'Saat memindai produk susu segar atau roti, ketelitian tambahan apa yang perlu diperhatikan kasir?',
    options: [
      'Warna baju pelanggan',
      'Tanggal kedaluwarsa (expired date) dan kondisi kemasan produk',
      'Berat badan pelanggan',
      'Nomor seri mesin pendingin',
    ],
    correctIndex: 1,
    explanation: 'Pengecekan tanggal kedaluwarsa di titik akhir kasir mencegah barang kedaluwarsa terjual ke konsumen.',
  },
  {
    id: 27,
    category: 'Ketelitian & Logika',
    question:
      'Jika sebuah produk bertuliskan harga Rp12.500 di rak, namun saat di-scan di kasir muncul Rp15.000, dan ternyata periode promo berakhir kemarin tetapi label rak lupa dicabut. Langkah logis sesuai etika ritel adalah:',
    options: [
      'Menghardik pelanggan agar bayar Rp15.000 tanpa penjelasan',
      'Meminta maaf, mengonfirmasi ke supervisor untuk kebijakan penyesuaian harga sesuai aturan toko, dan segera meminta tim rak mencabut label lama',
      'Mengubah harga secara diam-diam di semua barang lain',
      'Membatalkan seluruh belanjaan pelanggan',
    ],
    correctIndex: 1,
    explanation: 'Penanganan cepat + perbaikan akar masalah (pencabutan label promo kadaluarsa) mencegah masalah berulang.',
  },
  {
    id: 28,
    category: 'Ketelitian & Logika',
    question:
      'Dalam menyusun uang kertas di dalam laci kasir (cash drawer), cara paling rapi dan mengurangi risiko salah ambil kembalian adalah:',
    options: [
      'Mencampur semua pecahan menjadi satu tumpukan',
      'Memisahkan tiap slot berdasarkan nominal pecahan dan menyusun searah menghadap ke atas',
      'Melipat uang menjadi empat bagian kecil',
      'Menaruh uang logam di atas uang kertas Rp100.000',
    ],
    correctIndex: 1,
    explanation: 'Uang yang tersusun rapi per nominal dan searah mempercepat penghitungan dan mencegah salah ambil pecahan.',
  },
  {
    id: 29,
    category: 'Ketelitian & Logika',
    question:
      'Sebuah struk menunjukkan: Subtotal Rp150.000, Diskon Rp15.000, Biaya Kantong Belanja Rp500. Berapa total akhir yang seharusnya muncul?',
    options: ['Rp134.500', 'Rp135.500', 'Rp136.500', 'Rp165.500'],
    correctIndex: 1,
    explanation: '150.000 - 15.000 + 500 = Rp135.500.',
  },
  {
    id: 30,
    category: 'Ketelitian & Logika',
    question:
      'Pelanggan membeli 4 karton air mineral (isi 24 botol per karton). Kasir hanya men-scan 1 botol lalu menekan qty = 4 tanpa kode karton. Apa dampak kesalahan logika input tersebut?',
    options: [
      'Toko untung besar karena harga lebih mahal',
      'Terjadi kerugian pendapatan dan selisih stok besar karena hanya terhitung harga 4 botol eceran bukan 4 karton',
      'Tidak berpengaruh pada laporan keuangan',
      'Pelanggan otomatis membayar dua kali lipat',
    ],
    correctIndex: 1,
    explanation: 'Kasir wajib memastikan satuan input (pcs vs karton/dus) sesuai barang fisik yang dibeli.',
  },
  // 31-40: Keuangan & Akuntansi
  {
    id: 31,
    category: 'Keuangan & Akuntansi',
    question:
      'Saldo dana kas kecil (petty cash) metode imprest ditetapkan Rp3.000.000. Selama seminggu terdapat bukti pengeluaran Rp1.850.000 dan sisa uang tunai Rp1.150.000. Berapa dana pengisian kembali (replenishment) yang dicairkan?',
    options: ['Rp1.150.000', 'Rp1.850.000', 'Rp3.000.000', 'Rp4.850.000'],
    correctIndex: 1,
    explanation: 'Pada metode imprest, pengisian kembali dilakukan sebesar total bukti pengeluaran yaitu Rp1.850.000 agar saldo kembali ke plafon Rp3.000.000.',
  },
  {
    id: 32,
    category: 'Keuangan & Akuntansi',
    question:
      'Pada penutupan shift, total penerimaan kas tunai menurut sistem billing adalah Rp18.450.000, sedangkan uang fisik yang disetor berjumlah Rp18.400.000. Selisih Rp50.000 yang belum ditemukan penyebabnya dicatat sebagai:',
    options: [
      'Laba lain-lain kasir',
      'Selisih kas kurang (cash shortage) dan dibuatkan Berita Acara',
      'Penghapusan piutang pasien',
      'Pendapatan jasa giro bank',
    ],
    correctIndex: 1,
    explanation: 'Kekurangan uang fisik dibanding catatan sistem dicatat sebagai selisih kas kurang disertai Berita Acara pemeriksaan kas.',
  },
  {
    id: 33,
    category: 'Keuangan & Akuntansi',
    question:
      'Total tagihan pasien rawat inap adalah Rp7.500.000. Sebesar Rp5.500.000 dijamin asuransi mitra dan Rp2.000.000 merupakan selisih biaya yang dibayar tunai keluarga pasien. Pencatatan keuangan yang tepat adalah:',
    options: [
      'Mencatat seluruh Rp7.500.000 sebagai kas tunai',
      'Mencatat Rp2.000.000 sebagai penerimaan kas/bank dan Rp5.500.000 sebagai piutang asuransi',
      'Mencatat Rp5.500.000 sebagai utang gaji dokter',
      'Tidak perlu menerbitkan kuitansi untuk selisih biaya',
    ],
    correctIndex: 1,
    explanation: 'Bagian yang dibayar langsung masuk ke kas/bank, sedangkan porsi penjaminan asuransi dicatat sebagai piutang asuransi.',
  },
  {
    id: 34,
    category: 'Keuangan & Akuntansi',
    question:
      'Pasien menyetor uang muka (deposit) rawat inap Rp4.000.000. Saat pulang, total tagihan final adalah Rp6.250.000. Bagaimana sisa pembayaran dan pengakuan akuntansi deposit sebelum tagihan final diterbitkan?',
    options: [
      'Sisa bayar Rp2.250.000; deposit diakui sebagai beban operasional',
      'Sisa bayar Rp2.250.000; deposit dicatat sebagai liabilitas/uang muka pasien sebelum tagihan final diterbitkan',
      'Sisa bayar Rp4.000.000; deposit hangus otomatis',
      'Sisa bayar Rp10.250.000; deposit dicatat sebagai modal pemilik',
    ],
    correctIndex: 1,
    explanation: 'Uang muka pasien merupakan kewajiban (uang muka diterima di muka) sampai layanan final ditagihkan; sisa pelunasannya Rp6.250.000 - Rp4.000.000 = Rp2.250.000.',
  },
  {
    id: 35,
    category: 'Keuangan & Akuntansi',
    question:
      'Jasa medis bruto seorang dokter spesialis pada bulan berjalan adalah Rp20.000.000. Jika dipotong pajak sebesar 2,5% dari jasa bruto tersebut, berapa jasa medis bersih yang ditransfer?',
    options: ['Rp19.000.000', 'Rp19.500.000', 'Rp19.750.000', 'Rp20.500.000'],
    correctIndex: 1,
    explanation: 'Potongan pajak = 2,5% × Rp20.000.000 = Rp500.000, sehingga jasa bersih Rp19.500.000.',
  },
  {
    id: 36,
    category: 'Keuangan & Akuntansi',
    question:
      'Rumah sakit menerima pembayaran via mesin EDC senilai Rp10.000.000 dengan biaya administrasi bank (MDR) 1,5% yang dipotong langsung saat pencairan settlement. Berapa dana bersih yang masuk ke rekening bank?',
    options: ['Rp9.850.000', 'Rp9.900.000', 'Rp9.985.000', 'Rp10.150.000'],
    correctIndex: 0,
    explanation: 'MDR = 1,5% × Rp10.000.000 = Rp150.000. Dana bersih masuk rekening = Rp9.850.000.',
  },
  {
    id: 37,
    category: 'Keuangan & Akuntansi',
    question:
      'Mengapa dalam pengendalian internal keuangan rumah sakit, petugas kasir loket dipisahkan dari petugas yang menyetujui jurnal penyesuaian dan rekonsiliasi bank pusat?',
    options: [
      'Agar antrean loket menjadi lebih panjang',
      'Untuk mencegah penyalahgunaan kas, manipulasi pencatatan, dan memastikan pengecekan silang independen',
      'Supaya hanya satu orang yang mengetahui saldo bank',
      'Untuk menghapus kewajiban membuat laporan kas harian',
    ],
    correctIndex: 1,
    explanation: 'Pemisahan fungsi (segregation of duties) mencegah kecurangan dan menjamin verifikasi independen antar bagian.',
  },
  {
    id: 38,
    category: 'Keuangan & Akuntansi',
    question:
      'Sebelum bagian keuangan mencairkan penggantian biaya pembelian operasional, syarat bukti transaksi minimal yang wajib diverifikasi adalah:',
    options: [
      'Laporan lisan tanpa kuitansi',
      'Nota/faktur asli bertanggal dengan rincian item jelas, stempel/tanda tangan toko, serta otorisasi pejabat berwenang',
      'Foto barang tanpa nominal harga',
      'Kertas coretan estimasi bulan depan',
    ],
    correctIndex: 1,
    explanation: 'Pengeluaran keuangan harus didukung bukti eksternal asli yang sah dan persetujuan berjenjang.',
  },
  {
    id: 39,
    category: 'Keuangan & Akuntansi',
    question:
      'Harga pokok pembelian (HPP) suatu alat habis pakai medis adalah Rp80.000 dan ditetapkan harga jual dengan markup 25% dari HPP. Berapa harga jual sebelum diskon?',
    options: ['Rp95.000', 'Rp100.000', 'Rp105.000', 'Rp125.000'],
    correctIndex: 1,
    explanation: 'Markup = 25% × Rp80.000 = Rp20.000, sehingga harga jual = Rp80.000 + Rp20.000 = Rp100.000.',
  },
  {
    id: 40,
    category: 'Keuangan & Akuntansi',
    question:
      'Pasien melunasi tagihan via QRIS pada pukul 23.55 tanggal 31 Maret dan batas cut-off tutup hari kasir adalah pukul 24.00. Bagaimana pencatatan cut-off keuangan yang benar?',
    options: [
      'Dimasukkan ke transaksi bulan Februari',
      'Diakui pada tanggal transaksi 31 Maret selama settlement/mutasi terverifikasi sebelum batas cut-off',
      'Diabaikan hingga akhir tahun',
      'Dicatat ganda pada 31 Maret dan 1 April',
    ],
    correctIndex: 1,
    explanation: 'Prinsip pisah batas (cut-off) mengakui pendapatan sesuai tanggal terjadinya transaksi yang sah.',
  },
];

export function getClientMcqQuestions(): McqQuestionClient[] {
  return MCQ_BANK.map(({ id, category, question, options }) => ({
    id,
    category,
    question,
    options,
  }));
}

export function gradeMcqAnswers(mcqAnswers: Record<number, number>): {
  correctCount: number;
  totalQuestions: number;
  score: number;
} {
  let correctCount = 0;
  for (const q of MCQ_BANK) {
    if (mcqAnswers[q.id] === q.correctIndex) {
      correctCount++;
    }
  }
  const totalQuestions = MCQ_BANK.length;
  const score = Math.round((correctCount / totalQuestions) * 100);
  return { correctCount, totalQuestions, score };
}

export function gradeShortAnswers(shortAnswers: Record<string, string>): number {
  let totalScore = 0;
  for (const prompt of SHORT_ANSWER_PROMPTS) {
    const answer = (shortAnswers[prompt.id] ?? '').trim().toLowerCase();
    if (!answer) continue;

    const words = answer.split(/\s+/).filter(Boolean).length;
    const matchedKeywords = prompt.keywords.filter((kw) => answer.includes(kw)).length;

    // 40 pts for substantive length (>= 8 words), 60 pts for keyword alignment (>= 2 keywords)
    const lengthScore = Math.min(40, Math.round((words / 12) * 40));
    const keywordScore = Math.min(60, Math.round((matchedKeywords / 3) * 60));
    totalScore += Math.min(100, lengthScore + keywordScore);
  }
  return Math.round(totalScore / SHORT_ANSWER_PROMPTS.length);
}

export function gradeEssaysAndPersonality(
  essayAnswers: Record<string, string>,
  shortAnswers: Record<string, string>,
  mcqScore: number,
  excelScore: number
): {
  essayScore: number;
  personalitySummary: PersonalitySummary;
} {
  let essayTotal = 0;
  const traitScores: Record<string, number> = {
    integrity: 0,
    serviceOrientation: 0,
    accuracy: 0,
    stressResilience: 0,
  };

  ESSAY_PROMPTS.forEach((prompt, idx) => {
    const text = (essayAnswers[prompt.id] ?? '').trim().toLowerCase();
    const words = text.split(/\s+/).filter(Boolean).length;
    const kwHits = prompt.rubricKeywords.filter((kw) => text.includes(kw)).length;

    const lengthPart = text.length === 0 ? 0 : Math.min(50, Math.round((words / prompt.minWords) * 50));
    const depthPart = Math.min(50, Math.round((kwHits / 4) * 50));
    const score = Math.min(100, lengthPart + depthPart);
    essayTotal += score;

    if (idx === 0) traitScores.integrity = score;
    if (idx === 1) traitScores.stressResilience = score;
    if (idx === 2) traitScores.accuracy = score;
  });

  const essayScore = Math.round(essayTotal / ESSAY_PROMPTS.length);

  // Blend MCQ + Isian (3 kasus) + Essay (3 essay) into personality profile
  const isianIntegrity = (() => {
    const a1 = (shortAnswers['isian_1'] ?? '').toLowerCase();
    const a3 = (shortAnswers['isian_3'] ?? '').toLowerCase();
    const hits = ['lapor', 'jujur', 'sop', 'tolak', 'supervisor', 'atasan', 'keuangan'].filter(
      (k) => a1.includes(k) || a3.includes(k)
    ).length;
    return Math.min(100, 35 + hits * 15);
  })();

  const integrity = Math.round(traitScores.integrity * 0.6 + isianIntegrity * 0.4);
  const accuracy = Math.round(traitScores.accuracy * 0.4 + excelScore * 0.35 + mcqScore * 0.25);
  const stressResilience = Math.round(
    traitScores.stressResilience * 0.65 +
      ((shortAnswers['isian_2'] ?? '').trim().length > 20 ? 85 : 35) * 0.35
  );
  const serviceOrientation = Math.round(
    essayScore * 0.5 +
      ((shortAnswers['isian_2'] ?? '').trim().length > 20 ? 85 : 35) * 0.25 +
      mcqScore * 0.25
  );

  const avgTrait = Math.round((integrity + accuracy + stressResilience + serviceOrientation) / 4);
  const overallLabel =
    avgTrait >= 80
      ? 'Sangat Direkomendasikan (Integritas & Ketelitian Tinggi)'
      : avgTrait >= 65
        ? 'Layak Dipertimbangkan (Potensi Baik)'
        : 'Perlu Evaluasi Lanjutan / Wawancara Khusus';

  const notes = `Integritas ${integrity}%, Ketelitian ${accuracy}%, Pelayanan ${serviceOrientation}%, Ketahanan Tekanan ${stressResilience}%.`;

  return {
    essayScore,
    personalitySummary: {
      integrity,
      accuracy,
      serviceOrientation,
      stressResilience,
      overallLabel,
      notes,
    },
  };
}

export function evaluateFullCandidateExam(params: {
  mcqAnswers: Record<number, number>;
  shortAnswers: Record<string, string>;
  essayAnswers: Record<string, string>;
  excelCellsByCase: Record<string, Record<string, string>>;
  tabSwitchCount: number;
}): {
  mcqCorrectCount: number;
  mcqTotalQuestions: number;
  mcqScore: number;
  shortAnswerScore: number;
  essayScore: number;
  personalitySummary: PersonalitySummary;
  excelEvaluations: ReturnType<typeof evaluateAllExcelStudyCases>['evaluations'];
  excelCaseScores: Record<string, number>;
  excelScore: number;
  totalWeightedScore: number;
  validationStatus: ValidationStatus;
  recommendation: RecommendationStatus;
} {
  const mcq = gradeMcqAnswers(params.mcqAnswers);
  const shortAnswerScore = gradeShortAnswers(params.shortAnswers);
  const excel = evaluateAllExcelStudyCases(params.excelCellsByCase);
  const essayAndPersonality = gradeEssaysAndPersonality(
    params.essayAnswers,
    params.shortAnswers,
    mcq.score,
    excel.score
  );

  const totalWeightedScore = Math.round(
    mcq.score * 0.4 +
      excel.score * 0.25 +
      essayAndPersonality.essayScore * 0.2 +
      shortAnswerScore * 0.15
  );

  let recommendation: RecommendationStatus = 'TIDAK_LULUS';
  let validationStatus: ValidationStatus = 'TERVALIDASI_TIDAK_LULUS';

  if (
    totalWeightedScore >= 75 &&
    mcq.score >= 65 &&
    excel.score >= 50 &&
    essayAndPersonality.personalitySummary.integrity >= 60
  ) {
    recommendation = 'LULUS';
    validationStatus = 'TERVALIDASI_LULUS';
  } else if (totalWeightedScore >= 58) {
    recommendation = 'DIPERTIMBANGKAN';
    validationStatus = 'TERVALIDASI_CADANGAN';
  }

  return {
    mcqCorrectCount: mcq.correctCount,
    mcqTotalQuestions: mcq.totalQuestions,
    mcqScore: mcq.score,
    shortAnswerScore,
    essayScore: essayAndPersonality.essayScore,
    personalitySummary: essayAndPersonality.personalitySummary,
    excelEvaluations: excel.evaluations,
    excelCaseScores: excel.caseScores,
    excelScore: excel.score,
    totalWeightedScore,
    validationStatus,
    recommendation,
  };
}
