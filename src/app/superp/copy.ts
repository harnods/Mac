export type Lang = "en" | "id";

export const APP_URL = "https://backoffice.superp.app";
export const SIGNUP_URL = `${APP_URL}/signup`;
export const LOGIN_URL = `${APP_URL}/login`;
export const HELP_URL = `${APP_URL}/help-center`;

const en = {
  nav: { help: "Help Center", signIn: "Sign in" },
  hero: {
    title: "Run & grow your cafe",
    sub: "Superp keeps your menu, recipes, stock, purchasing, sales and crew in one back office, so the numbers you need are always up to date.",
    cta: "Get started for free",
    checks: ["Free trial, no credit card required", "Store and HR apps included", "Crew app for every phone"],
  },
  grid: [
    {
      title: "Recipes & product costs",
      body: "Build every product from its recipe and know exactly what each cup and plate costs to make. When ingredient prices change, your costs follow.",
    },
    {
      title: "Stock that counts itself",
      body: "Every sale takes stock down by recipe. Daily counts, adjustments and stock loss show what really happened behind the bar.",
    },
    {
      title: "Purchasing without chasing",
      body: "Purchase requests, supplier orders and goods received in one flow. Know what to buy before you run out, and what you paid for it.",
    },
    {
      title: "A menu book that makes itself",
      body: "Your products become a ready menu, with photos or text only, in the theme you pick. Save it as a PDF to print or send, or share a public link guests open on their phone.",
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
    { title: "For restaurants", body: "Prep orders for the kitchen, bookings with down payments and stock that follows every plate sold." },
    { title: "For bakeries", body: "Turn recipes into daily prep, track what goes to waste and reorder flour and butter on time." },
    { title: "For growing teams", body: "Schedules, attendance and payroll for every crew, with roles that show each person only what they need." },
  ],
  alt: {
    hero: "A barista serving coffee and a pastry to a customer at the counter",
    sales: "Sales summary in the Superp back office",
    clock: "Crew app: attendance",
    recipe: "Recipe with ingredient costs and COGS",
    stock: "Stock count in progress",
    purchase: "Purchase with items and costs",
    schedule: "Crew schedule for the month",
    crewSchedule: "Crew app: schedule",
    payslip: "Crew app: payslip",
    menu: "Menu engineering report",
    menuBook: "Menu book with product photos",
    payroll: "Payroll run with take home pay per crew",
    recruitment: "Recruitment board for a position",
  },
  cta: {
    title: "Start a free trial",
    sub: "Set up your cafe in minutes, no credit card required",
    button: "Get started for free",
    checks: ["Free trial, no credit card required", "Store and HR apps included", "Help Center in English and Bahasa"],
  },
  footer: {
    cols: [
      { title: "Store", links: [["Recipes", "#features"], ["Inventory", "#features"], ["Purchasing", "#features"], ["Sales & reports", "#features"]] },
      { title: "HR", links: [["Crew", "#hr"], ["Attendance", "#hr"], ["Schedule", "#hr"], ["Payroll", "#hr"], ["Crew app", "#crew"]] },
      { title: "Resources", links: [["Help Center", HELP_URL], ["Getting started", `${HELP_URL}/getting-started`], ["FAQ", `${HELP_URL}/faq`]] },
      { title: "Account", links: [["Create an account", SIGNUP_URL], ["Sign in", LOGIN_URL]] },
    ],
    rights: "Superp",
  },
};

type Copy = typeof en;

const id: Copy = {
  nav: { help: "Pusat Bantuan", signIn: "Masuk" },
  hero: {
    title: "Kelola & kembangkan kafe Anda",
    sub: "Superp menyatukan menu, resep, stok, pembelian, penjualan dan crew dalam satu back office, jadi angka yang Anda butuhkan selalu terbaru.",
    cta: "Mulai gratis",
    checks: ["Coba gratis, tanpa kartu kredit", "Termasuk aplikasi Toko dan HR", "Aplikasi crew di setiap ponsel"],
  },
  grid: [
    {
      title: "Resep & biaya produk",
      body: "Susun setiap produk dari resepnya dan ketahui persis berapa biaya membuat tiap gelas dan piring. Saat harga bahan berubah, biaya ikut menyesuaikan.",
    },
    {
      title: "Stok yang menghitung sendiri",
      body: "Setiap penjualan mengurangi stok sesuai resep. Hitung stok harian, penyesuaian dan stok hilang menunjukkan apa yang sebenarnya terjadi di bar.",
    },
    {
      title: "Pembelian tanpa repot",
      body: "Permintaan pembelian, pesanan ke supplier dan penerimaan barang dalam satu alur. Tahu apa yang harus dibeli sebelum habis, dan berapa harganya.",
    },
    {
      title: "Buku menu yang jadi sendiri",
      body: "Produk Anda langsung jadi menu siap pakai, dengan foto atau teks saja, dalam tema pilihan Anda. Simpan sebagai PDF untuk dicetak atau dikirim, atau bagikan link publik yang dibuka tamu di ponsel.",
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
    { title: "Untuk restoran", body: "Prep order untuk dapur, reservasi dengan uang muka dan stok yang mengikuti setiap piring terjual." },
    { title: "Untuk bakery", body: "Ubah resep jadi prep harian, pantau yang terbuang dan pesan ulang tepung dan mentega tepat waktu." },
    { title: "Untuk tim yang bertumbuh", body: "Jadwal, absensi dan penggajian untuk semua crew, dengan role yang hanya menampilkan apa yang dibutuhkan." },
  ],
  alt: {
    hero: "Barista menyajikan kopi dan pastry ke pelanggan di meja kasir",
    sales: "Ringkasan penjualan di back office Superp",
    clock: "Aplikasi crew: absensi",
    recipe: "Resep dengan biaya bahan dan COGS",
    stock: "Hitung stok sedang berjalan",
    purchase: "Pembelian dengan item dan biaya",
    schedule: "Jadwal crew sebulan",
    crewSchedule: "Aplikasi crew: jadwal",
    payslip: "Aplikasi crew: slip gaji",
    menu: "Laporan menu engineering",
    menuBook: "Buku menu dengan foto produk",
    payroll: "Penggajian dengan take home pay per crew",
    recruitment: "Papan rekrutmen untuk satu posisi",
  },
  cta: {
    title: "Mulai coba gratis",
    sub: "Siapkan kafe Anda dalam hitungan menit, tanpa kartu kredit",
    button: "Mulai gratis",
    checks: ["Coba gratis, tanpa kartu kredit", "Termasuk aplikasi Toko dan HR", "Pusat Bantuan dalam Inggris dan Bahasa"],
  },
  footer: {
    cols: [
      { title: "Toko", links: [["Resep", "#features"], ["Inventaris", "#features"], ["Pembelian", "#features"], ["Penjualan & laporan", "#features"]] },
      { title: "HR", links: [["Crew", "#hr"], ["Absensi", "#hr"], ["Jadwal", "#hr"], ["Penggajian", "#hr"], ["Aplikasi crew", "#crew"]] },
      { title: "Sumber", links: [["Pusat Bantuan", HELP_URL], ["Memulai", `${HELP_URL}/getting-started`], ["FAQ", `${HELP_URL}/faq`]] },
      { title: "Akun", links: [["Buat akun", SIGNUP_URL], ["Masuk", LOGIN_URL]] },
    ],
    rights: "Superp",
  },
};

export const COPY: Record<Lang, Copy> = { en, id };
