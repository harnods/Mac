export type Lang = "en" | "id";

export const APP_URL = "https://backoffice.superp.app";
export const SIGNUP_URL = `${APP_URL}/signup`;
export const LOGIN_URL = `${APP_URL}/login`;
export const HELP_URL = `${APP_URL}/help-center`;

const en = {
  nav: { features: "Features", hr: "HR & Payroll", crew: "Crew app", help: "Help Center", trial: "Start Free Trial", signIn: "Sign In" },
  laurels: [
    ["Made for", "CAFES & F&B"],
    ["All in one", "STORE + HR"],
    ["Two languages", "EN & BAHASA"],
  ],
  hero: {
    title: "Run & Grow Your Cafe",
    sub: "Superp keeps your menu, recipes, stock, purchasing, sales and crew in one back office, so the numbers you need are always up to date.",
    cta: "Get Started for Free",
    checks: ["Free trial, no credit card required", "Store and HR apps included", "Crew app for every phone"],
    flow: ["Record sales", "Deduct stock by recipe", "Reorder from supplier", "Run payroll"],
    order: "Order #1042",
    payslip: "Payslip",
    period: "December 2026",
  },
  grid: [
    {
      title: "Recipes & Product Costs",
      body: "Build every product from its recipe and know exactly what each cup and plate costs to make. When ingredient prices change, your costs follow.",
      cta: "Recipes",
    },
    {
      title: "Stock That Counts Itself",
      body: "Every sale takes stock down by recipe. Daily counts, adjustments and stock loss show what really happened behind the bar.",
      cta: "Inventory",
    },
    {
      title: "Purchasing Without Chasing",
      body: "Purchase requests, supplier orders and goods received in one flow. Know what to buy before you run out, and what you paid for it.",
      cta: "Purchasing",
    },
    {
      title: "Everything in One Place",
      body: "Products, prep orders, sales, bookings, reports, crew, attendance and payroll. One login, with only the access each person needs.",
      cta: "All features",
    },
  ],
  products: [
    { name: "Iced Latte", cost: "Cost 9.800", price: "Rp 32.000", margin: "69%" },
    { name: "Matcha", cost: "Cost 11.200", price: "Rp 35.000", margin: "68%" },
    { name: "Croissant", cost: "Cost 8.500", price: "Rp 25.000", margin: "66%" },
  ],
  stock: [
    { name: "Fresh milk", qty: "12,4 L", pct: 72 },
    { name: "Espresso beans", qty: "3,2 kg", pct: 38 },
    { name: "Matcha powder", qty: "0,6 kg", pct: 14 },
    { name: "Butter croissant", qty: "28 pcs", pct: 56 },
  ],
  po: {
    title: "Purchase order",
    number: "PO-0318",
    supplier: "Kopi Nusantara",
    lines: [["Espresso beans", "5 kg"], ["Fresh milk", "24 L"], ["Cups 12 oz", "500 pcs"]],
    total: "Total",
    amount: "Rp 2.840.000",
    status: "Received",
  },
  modules: ["Products", "Recipes", "Inventory", "Prep", "Purchasing", "Sales", "Bookings", "Reports", "Menu book", "Crew", "Attendance", "Schedule", "Overtime", "Time off", "Payroll"],
  hr: {
    title: "HR & Payroll Built for Shift Work",
    body: "Plan shifts with schedule patterns, track attendance and overtime, approve time off and run payroll with allowances, all from the same back office.",
    cta: "Explore HR",
    flow: ["Crew clocked in 07:58", "Overtime approved", "Payroll ready"],
    onTime: "On time",
  },
  crewApp: {
    title: "A Crew App in Every Pocket",
    body: "Crew clock in and out from their phone, check their schedule, record overtime, ask for time off and open their payslip. No extra device needed.",
    cta: "About the crew app",
    card: [
      ["schedule", "This week"],
      ["mon", "07:00 - 15:00  Bar"],
      ["tue", "07:00 - 15:00  Bar"],
      ["wed", "Day off"],
      ["thu", "14:00 - 22:00  Kitchen"],
      ["clock_in", "07:58  On time"],
    ],
  },
  uses: [
    { title: "For Coffee Shops", body: "Cost every drink to the gram, keep beans and milk in check and see which menu items earn the most." },
    { title: "For Restaurants", body: "Prep orders for the kitchen, bookings with down payments and stock that follows every plate sold." },
    { title: "For Bakeries", body: "Turn recipes into daily prep, track what goes to waste and reorder flour and butter on time." },
    { title: "For Growing Teams", body: "Schedules, attendance and payroll for every crew, with roles that show each person only what they need." },
  ],
  learnMore: "Learn More",
  cta: {
    title: "Start a Free Trial",
    sub: "Set up your cafe in minutes, no credit card required",
    button: "Get Started for Free",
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
  nav: { features: "Fitur", hr: "HR & Gaji", crew: "Aplikasi crew", help: "Pusat Bantuan", trial: "Coba Gratis", signIn: "Masuk" },
  laurels: [
    ["Dibuat untuk", "KAFE & F&B"],
    ["Semua jadi satu", "TOKO + HR"],
    ["Dua bahasa", "EN & BAHASA"],
  ],
  hero: {
    title: "Kelola & Kembangkan Kafe Anda",
    sub: "Superp menyatukan menu, resep, stok, pembelian, penjualan dan crew dalam satu back office, jadi angka yang Anda butuhkan selalu terbaru.",
    cta: "Mulai Gratis",
    checks: ["Coba gratis, tanpa kartu kredit", "Termasuk aplikasi Toko dan HR", "Aplikasi crew di setiap ponsel"],
    flow: ["Catat penjualan", "Kurangi stok sesuai resep", "Pesan ulang ke supplier", "Jalankan penggajian"],
    order: "Order #1042",
    payslip: "Slip gaji",
    period: "Desember 2026",
  },
  grid: [
    {
      title: "Resep & Biaya Produk",
      body: "Susun setiap produk dari resepnya dan ketahui persis berapa biaya membuat tiap gelas dan piring. Saat harga bahan berubah, biaya ikut menyesuaikan.",
      cta: "Resep",
    },
    {
      title: "Stok yang Menghitung Sendiri",
      body: "Setiap penjualan mengurangi stok sesuai resep. Hitung stok harian, penyesuaian dan stok hilang menunjukkan apa yang sebenarnya terjadi di bar.",
      cta: "Inventaris",
    },
    {
      title: "Pembelian Tanpa Repot",
      body: "Permintaan pembelian, pesanan ke supplier dan penerimaan barang dalam satu alur. Tahu apa yang harus dibeli sebelum habis, dan berapa harganya.",
      cta: "Pembelian",
    },
    {
      title: "Semua di Satu Tempat",
      body: "Produk, prep order, penjualan, reservasi, laporan, crew, absensi dan penggajian. Satu login, dengan akses sesuai kebutuhan tiap orang.",
      cta: "Semua fitur",
    },
  ],
  products: [
    { name: "Iced Latte", cost: "Biaya 9.800", price: "Rp 32.000", margin: "69%" },
    { name: "Matcha", cost: "Biaya 11.200", price: "Rp 35.000", margin: "68%" },
    { name: "Croissant", cost: "Biaya 8.500", price: "Rp 25.000", margin: "66%" },
  ],
  stock: [
    { name: "Susu segar", qty: "12,4 L", pct: 72 },
    { name: "Biji espresso", qty: "3,2 kg", pct: 38 },
    { name: "Bubuk matcha", qty: "0,6 kg", pct: 14 },
    { name: "Butter croissant", qty: "28 pcs", pct: 56 },
  ],
  po: {
    title: "Pesanan pembelian",
    number: "PO-0318",
    supplier: "Kopi Nusantara",
    lines: [["Biji espresso", "5 kg"], ["Susu segar", "24 L"], ["Gelas 12 oz", "500 pcs"]],
    total: "Total",
    amount: "Rp 2.840.000",
    status: "Diterima",
  },
  modules: ["Produk", "Resep", "Inventaris", "Prep", "Pembelian", "Penjualan", "Reservasi", "Laporan", "Buku menu", "Crew", "Absensi", "Jadwal", "Lembur", "Cuti", "Gaji"],
  hr: {
    title: "HR & Gaji untuk Kerja Shift",
    body: "Atur shift dengan pola jadwal, pantau absensi dan lembur, setujui cuti dan jalankan penggajian lengkap dengan tunjangan, semuanya dari back office yang sama.",
    cta: "Lihat HR",
    flow: ["Crew clock in 07:58", "Lembur disetujui", "Penggajian siap"],
    onTime: "Tepat waktu",
  },
  crewApp: {
    title: "Aplikasi Crew di Setiap Saku",
    body: "Crew clock in dan clock out dari ponsel, cek jadwal, catat lembur, ajukan cuti dan buka slip gaji. Tanpa perangkat tambahan.",
    cta: "Tentang aplikasi crew",
    card: [
      ["jadwal", "Minggu ini"],
      ["sen", "07:00 - 15:00  Bar"],
      ["sel", "07:00 - 15:00  Bar"],
      ["rab", "Libur"],
      ["kam", "14:00 - 22:00  Dapur"],
      ["clock_in", "07:58  Tepat waktu"],
    ],
  },
  uses: [
    { title: "Untuk Coffee Shop", body: "Hitung biaya tiap minuman sampai gram, jaga stok biji kopi dan susu, dan lihat menu mana yang paling untung." },
    { title: "Untuk Restoran", body: "Prep order untuk dapur, reservasi dengan uang muka dan stok yang mengikuti setiap piring terjual." },
    { title: "Untuk Bakery", body: "Ubah resep jadi prep harian, pantau yang terbuang dan pesan ulang tepung dan mentega tepat waktu." },
    { title: "Untuk Tim yang Bertumbuh", body: "Jadwal, absensi dan penggajian untuk semua crew, dengan role yang hanya menampilkan apa yang dibutuhkan." },
  ],
  learnMore: "Selengkapnya",
  cta: {
    title: "Mulai Coba Gratis",
    sub: "Siapkan kafe Anda dalam hitungan menit, tanpa kartu kredit",
    button: "Mulai Gratis",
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
