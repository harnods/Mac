export type Lang = "en" | "id";

export const APP_URL = "https://backoffice.superp.app";
export const SIGNUP_URL = `${APP_URL}/signup`;
export const LOGIN_URL = `${APP_URL}/login`;
export const HELP_URL = `${APP_URL}/help-center`;

// Positioning: Superp is the back office (back of house) for F&B, the companion
// to the POS a cafe or restaurant already uses. The POS rings up the sale;
// Superp runs everything behind it.
const en = {
  chat: "Hi! How can we help you?",
  signIn: "Sign in",
  getStarted: "Get started",
  hero: {
    title: "The back office behind your POS",
    sub: "Your POS rings up the sale. Superp runs the back of house: recipes and food cost, stock, purchasing, bookings, reports and your crew, in one place made for F&B.",
    cta: "Get started for free",
    checks: ["Works alongside the POS you already use", "Store and HR apps included", "Free trial, no credit card required"],
  },
  grid: [
    {
      title: "Recipes & food cost",
      body: "Build every menu item from its recipe and know what each cup and plate costs to make. When ingredient prices change, your food cost follows.",
    },
    {
      title: "Stock that keeps up with your POS",
      body: "Import the day's sales from your POS export and stock goes down by recipe. Daily counts and adjustments show what really happened in the kitchen and behind the bar.",
    },
    {
      title: "Purchasing without chasing",
      body: "Purchase requests, supplier orders and goods received in one flow. Know what to buy before you run out, and what you paid for it.",
    },
    {
      title: "Bookings with pre-orders",
      body: "Take reservations and private events, send guests a link to pre-order from your menu, track down payments, and hand the kitchen a prep list for the day.",
    },
    {
      title: "Reports that make sense",
      body: "Sales, food cost, menu engineering, purchases, stock value and waste, all from the same numbers. See what earns, what costs, and what to change.",
    },
    {
      title: "A menu book that makes itself",
      body: "Your products become a ready menu, with photos or text only, in the theme you pick. Save it as a PDF to print or send, or share a link guests open on their phone.",
    },
  ],
  hrGrid: [
    {
      title: "Payroll in a few clicks",
      body: "Salary, allowances, overtime and deductions add up from attendance. Preview the run, confirm it, and every crew gets a payslip.",
    },
    {
      title: "Shifts & scheduling",
      body: "Set your shifts once, build a schedule pattern and roll it out for the month. Everyone knows who works when.",
    },
    {
      title: "Recruitment without the spreadsheet",
      body: "Share one apply link, then move candidates from applied to screening, interview and offer on a simple board.",
    },
    {
      title: "Attendance from the crew app",
      body: "Crew clock in and out on their phone, take breaks and check their schedule and payslip. No extra device needed.",
    },
  ],
  uses: [
    { title: "For coffee shops", body: "Cost every drink to the gram, keep beans and milk in check and see which menu items earn the most." },
    { title: "For restaurants", body: "Prep lists for the kitchen, bookings with down payments and stock that follows every plate sold." },
    { title: "For bakeries", body: "Turn recipes into daily prep, track what goes to waste and reorder flour and butter on time." },
    { title: "For multi-crew teams", body: "Schedules, attendance and payroll for every crew, with roles that show each person only what they need." },
  ],
  alt: {
    hero: "A barista serving coffee and a pastry to a customer at the counter",
    clock: "Crew app: attendance",
    recipe: "Recipe with ingredient costs and COGS",
    stock: "Stock count in progress",
    purchase: "Purchase with items and costs",
    bookings: "Bookings calendar for the month",
    reports: "Sales summary report",
    schedule: "Crew schedule for the month",
    menuBook: "Menu book with product photos",
    payroll: "Payroll run with take home pay per crew",
    recruitment: "Recruitment board for a position",
  },
  cta: {
    title: "Keep your POS. Add the back office.",
    sub: "Set up Superp in minutes, no credit card required",
    button: "Get started for free",
    checks: ["Works alongside the POS you already use", "Store and HR apps included", "Help Center in English and Bahasa"],
  },
};

type Copy = typeof en;

const id: Copy = {
  chat: "Hai! Ada yang bisa kami bantu?",
  signIn: "Masuk",
  getStarted: "Mulai",
  hero: {
    title: "Back office di balik POS Anda",
    sub: "POS mencatat transaksi. Superp mengurus back of house: resep dan food cost, stok, pembelian, reservasi, laporan dan crew, dalam satu tempat khusus F&B.",
    cta: "Mulai gratis",
    checks: ["Berjalan bersama POS yang sudah Anda pakai", "Termasuk aplikasi Toko dan HR", "Coba gratis, tanpa kartu kredit"],
  },
  grid: [
    {
      title: "Resep & food cost",
      body: "Susun setiap menu dari resepnya dan ketahui berapa biaya membuat tiap gelas dan piring. Saat harga bahan berubah, food cost ikut menyesuaikan.",
    },
    {
      title: "Stok yang mengikuti POS",
      body: "Import penjualan harian dari file export POS dan stok berkurang sesuai resep. Hitung stok harian dan penyesuaian menunjukkan apa yang sebenarnya terjadi di dapur dan bar.",
    },
    {
      title: "Pembelian tanpa repot",
      body: "Permintaan pembelian, pesanan ke supplier dan penerimaan barang dalam satu alur. Tahu apa yang harus dibeli sebelum habis, dan berapa harganya.",
    },
    {
      title: "Reservasi dengan pre-order",
      body: "Terima reservasi dan acara privat, kirim link ke tamu untuk pre-order dari menu, pantau uang muka, dan berikan dapur daftar persiapan untuk hari itu.",
    },
    {
      title: "Laporan yang mudah dipahami",
      body: "Penjualan, food cost, menu engineering, pembelian, nilai stok dan waste, semuanya dari angka yang sama. Lihat apa yang menghasilkan, apa yang memakan biaya, dan apa yang perlu diubah.",
    },
    {
      title: "Buku menu yang jadi sendiri",
      body: "Produk Anda langsung jadi menu siap pakai, dengan foto atau teks saja, dalam tema pilihan Anda. Simpan sebagai PDF untuk dicetak atau dikirim, atau bagikan link yang dibuka tamu di ponsel.",
    },
  ],
  hrGrid: [
    {
      title: "Penggajian dalam beberapa klik",
      body: "Gaji, tunjangan, lembur dan potongan dihitung dari absensi. Pratinjau, konfirmasi, dan setiap crew menerima slip gaji.",
    },
    {
      title: "Shift & penjadwalan",
      body: "Atur shift sekali, buat pola jadwal dan terapkan untuk sebulan. Semua tahu siapa masuk kapan.",
    },
    {
      title: "Rekrutmen tanpa spreadsheet",
      body: "Bagikan satu link lamaran, lalu pindahkan kandidat dari melamar ke screening, interview dan penawaran di satu papan.",
    },
    {
      title: "Absensi dari aplikasi crew",
      body: "Crew clock in dan clock out di ponsel, ambil istirahat, dan cek jadwal serta slip gaji. Tanpa perangkat tambahan.",
    },
  ],
  uses: [
    { title: "Untuk coffee shop", body: "Hitung biaya tiap minuman sampai gram, jaga stok biji kopi dan susu, dan lihat menu mana yang paling untung." },
    { title: "Untuk restoran", body: "Daftar persiapan untuk dapur, reservasi dengan uang muka dan stok yang mengikuti setiap piring terjual." },
    { title: "Untuk bakery", body: "Ubah resep jadi prep harian, pantau yang terbuang dan pesan ulang tepung dan mentega tepat waktu." },
    { title: "Untuk tim dengan banyak crew", body: "Jadwal, absensi dan penggajian untuk semua crew, dengan role yang hanya menampilkan apa yang dibutuhkan." },
  ],
  alt: {
    hero: "Barista menyajikan kopi dan pastry ke pelanggan di meja kasir",
    clock: "Aplikasi crew: absensi",
    recipe: "Resep dengan biaya bahan dan COGS",
    stock: "Hitung stok sedang berjalan",
    purchase: "Pembelian dengan item dan biaya",
    bookings: "Kalender reservasi sebulan",
    reports: "Laporan ringkasan penjualan",
    schedule: "Jadwal crew sebulan",
    menuBook: "Buku menu dengan foto produk",
    payroll: "Penggajian dengan take home pay per crew",
    recruitment: "Papan rekrutmen untuk satu posisi",
  },
  cta: {
    title: "Tetap pakai POS Anda. Tambahkan back office-nya.",
    sub: "Siapkan Superp dalam hitungan menit, tanpa kartu kredit",
    button: "Mulai gratis",
    checks: ["Berjalan bersama POS yang sudah Anda pakai", "Termasuk aplikasi Toko dan HR", "Pusat Bantuan dalam Inggris dan Bahasa"],
  },
};

export const COPY: Record<Lang, Copy> = { en, id };
