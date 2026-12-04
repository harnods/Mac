/**
 * The public Help Center (/help-center): the article registry.
 *
 * Each article is two Markdown files beside this one: `<slug>.md` (English,
 * the source) and `<slug>.id.md` (Bahasa Indonesia). The files start with a
 * small front matter block (title, description); everything else ABOUT an
 * article (stable id, category, icon, related links, last update) lives here.
 *
 * Adding an article = two Markdown files + one entry in HELP_ARTICLES.
 * Screenshots live in public/help-media/ and are listed per article in
 * `shots/<slug>.json` (what to capture; see scripts/help-screenshots.mjs).
 *
 * This file has no file-system access so the browser can import it; the
 * Markdown is read on the server in ./load.ts.
 */
export type HelpLocale = "en" | "id";

export type HelpCategoryId =
  | "start"
  | "store-catalog"
  | "store-stock"
  | "store-trade"
  | "hr-people"
  | "hr-pay"
  | "admin"
  | "get-help";

type Localized = Record<HelpLocale, string>;

export interface HelpCategoryMeta {
  id: HelpCategoryId;
  /** Pixel icon base name from public/pixel-icons/ (rendered as `<icon>-outline.svg`). */
  icon: string;
  title: Localized;
  description: Localized;
}

export interface HelpArticleMeta {
  /** Stable reference. Never reuse one. */
  id: string;
  /** The URL segment after /help-center/. Changing it breaks every link to it. */
  slug: string;
  category: HelpCategoryId;
  /** Pixel icon base name from public/pixel-icons/. */
  icon: string;
  /** Slugs, in the order they are listed under "Related articles". */
  related: string[];
  /** When the article last changed, ISO 8601 with time and offset. */
  updatedAt: string;
}

export const HELP_CATEGORIES: HelpCategoryMeta[] = [
  {
    id: "start",
    icon: "home",
    title: { en: "Basics", id: "Dasar" },
    description: {
      en: "Create your account and set up your cafe.",
      id: "Buat akun dan siapkan cafe Anda.",
    },
  },
  {
    id: "store-catalog",
    icon: "products",
    title: { en: "Products and recipes", id: "Produk dan resep" },
    description: {
      en: "What you sell, what goes into it, and how it is grouped.",
      id: "Apa yang Anda jual, bahan penyusunnya, dan pengelompokannya.",
    },
  },
  {
    id: "store-stock",
    icon: "warehouse",
    title: { en: "Inventory and stock", id: "Inventori dan stok" },
    description: {
      en: "Ingredients, assets and prep items, and keeping their stock right.",
      id: "Bahan, aset, dan prep item, serta menjaga stoknya tetap benar.",
    },
  },
  {
    id: "store-trade",
    icon: "cart",
    title: { en: "Purchasing and sales", id: "Pembelian dan penjualan" },
    description: {
      en: "Buy from suppliers, record what you sell, and read the reports.",
      id: "Beli dari supplier, catat penjualan, dan baca laporannya.",
    },
  },
  {
    id: "hr-people",
    icon: "employee",
    title: { en: "Crew and schedules", id: "Crew dan jadwal" },
    description: {
      en: "Your crew, their shifts, and the app they use every day.",
      id: "Crew Anda, shift mereka, dan aplikasi yang mereka pakai setiap hari.",
    },
  },
  {
    id: "hr-pay",
    icon: "wallet",
    title: { en: "Attendance and payroll", id: "Kehadiran dan penggajian" },
    description: {
      en: "Attendance, overtime, time off and running payroll.",
      id: "Kehadiran, lembur, cuti, dan menjalankan penggajian.",
    },
  },
  {
    id: "admin",
    icon: "settings",
    title: { en: "Settings and access", id: "Pengaturan dan akses" },
    description: {
      en: "Business details, master data, users and what each role can do.",
      id: "Data bisnis, master data, pengguna, dan hak tiap role.",
    },
  },
  {
    id: "get-help",
    icon: "help",
    title: { en: "Get help", id: "Bantuan" },
    description: {
      en: "Fix common issues and find quick answers.",
      id: "Atasi masalah umum dan temukan jawaban cepat.",
    },
  },
];

const UPDATED = "2026-12-03T22:00:00+07:00";

export const HELP_ARTICLES: HelpArticleMeta[] = [
  { id: "SUP-HC-01", slug: "getting-started", category: "start", icon: "home", related: ["general-settings", "products", "crew"], updatedAt: UPDATED },

  { id: "SUP-HC-10", slug: "products", category: "store-catalog", icon: "products", related: ["recipes", "categories-units-stations", "sales"], updatedAt: UPDATED },
  { id: "SUP-HC-11", slug: "recipes", category: "store-catalog", icon: "book", related: ["products", "inventory-items", "prep-orders"], updatedAt: UPDATED },
  { id: "SUP-HC-12", slug: "categories-units-stations", category: "store-catalog", icon: "settings", related: ["products", "inventory-items", "recipes"], updatedAt: UPDATED },

  { id: "SUP-HC-20", slug: "inventory-items", category: "store-stock", icon: "warehouse", related: ["stock-adjustments", "stock-count", "suppliers"], updatedAt: UPDATED },
  { id: "SUP-HC-21", slug: "stock-adjustments", category: "store-stock", icon: "warehouse", related: ["inventory-items", "stock-count", "daily-stock-count"], updatedAt: UPDATED },
  { id: "SUP-HC-22", slug: "stock-count", category: "store-stock", icon: "task-todo", related: ["daily-stock-count", "stock-adjustments", "inventory-items"], updatedAt: UPDATED },
  { id: "SUP-HC-23", slug: "daily-stock-count", category: "store-stock", icon: "task-todo", related: ["stock-count", "stock-adjustments", "inventory-items"], updatedAt: UPDATED },
  { id: "SUP-HC-24", slug: "prep-orders", category: "store-stock", icon: "task-todo", related: ["recipes", "inventory-items", "stock-adjustments"], updatedAt: UPDATED },

  { id: "SUP-HC-30", slug: "purchase-requests", category: "store-trade", icon: "cart", related: ["purchases", "suppliers", "inventory-items"], updatedAt: UPDATED },
  { id: "SUP-HC-31", slug: "purchases", category: "store-trade", icon: "cart", related: ["purchase-requests", "suppliers", "inventory-items"], updatedAt: UPDATED },
  { id: "SUP-HC-32", slug: "suppliers", category: "store-trade", icon: "contact", related: ["purchases", "purchase-requests", "inventory-items"], updatedAt: UPDATED },
  { id: "SUP-HC-33", slug: "sales", category: "store-trade", icon: "sales", related: ["store-reports", "products", "recipes"], updatedAt: UPDATED },
  { id: "SUP-HC-34", slug: "store-reports", category: "store-trade", icon: "reports", related: ["sales", "general-settings"], updatedAt: UPDATED },

  { id: "SUP-HC-40", slug: "crew", category: "hr-people", icon: "profile", related: ["schedule", "users-and-roles", "crew-app"], updatedAt: UPDATED },
  { id: "SUP-HC-41", slug: "schedule", category: "hr-people", icon: "schedule", related: ["crew", "attendance", "crew-app"], updatedAt: UPDATED },
  { id: "SUP-HC-42", slug: "crew-app", category: "hr-people", icon: "employee", related: ["attendance", "overtime", "payroll"], updatedAt: UPDATED },
  { id: "SUP-HC-43", slug: "recruitment", category: "hr-people", icon: "id-card", related: ["crew", "hr-settings"], updatedAt: UPDATED },

  { id: "SUP-HC-50", slug: "attendance", category: "hr-pay", icon: "time", related: ["schedule", "overtime", "crew-app"], updatedAt: UPDATED },
  { id: "SUP-HC-51", slug: "overtime", category: "hr-pay", icon: "time", related: ["attendance", "payroll", "crew-app"], updatedAt: UPDATED },
  { id: "SUP-HC-52", slug: "time-off", category: "hr-pay", icon: "calendar", related: ["schedule", "payroll", "crew-app"], updatedAt: UPDATED },
  { id: "SUP-HC-53", slug: "payroll", category: "hr-pay", icon: "wallet", related: ["attendance", "overtime", "crew"], updatedAt: UPDATED },
  { id: "SUP-HC-54", slug: "hr-reports", category: "hr-pay", icon: "reports", related: ["attendance", "crew"], updatedAt: UPDATED },

  { id: "SUP-HC-60", slug: "general-settings", category: "admin", icon: "settings", related: ["categories-units-stations", "users-and-roles"], updatedAt: UPDATED },
  { id: "SUP-HC-61", slug: "users-and-roles", category: "admin", icon: "contact", related: ["crew", "hr-settings"], updatedAt: UPDATED },
  { id: "SUP-HC-62", slug: "hr-settings", category: "admin", icon: "settings", related: ["crew", "schedule", "payroll"], updatedAt: UPDATED },

  { id: "SUP-HC-90", slug: "faq", category: "get-help", icon: "help", related: ["troubleshooting", "getting-started"], updatedAt: UPDATED },
  { id: "SUP-HC-91", slug: "troubleshooting", category: "get-help", icon: "help", related: ["faq", "users-and-roles"], updatedAt: UPDATED },
];

/** Shown under "Popular articles" on the hub. */
export const POPULAR_SLUGS = ["products", "recipes", "crew", "attendance", "payroll", "stock-count"];

/** "New here? Start here": the first-day path, in order. */
export const FIRST_TIME_PATH: { slug: string; step: Localized }[] = [
  { slug: "getting-started", step: { en: "1. Create your account and look around", id: "1. Buat akun dan kenali tampilannya" } },
  { slug: "general-settings", step: { en: "2. Fill in your business details", id: "2. Isi data bisnis Anda" } },
  { slug: "products", step: { en: "3. Add what you sell", id: "3. Tambahkan produk yang Anda jual" } },
  { slug: "inventory-items", step: { en: "4. Add your ingredients", id: "4. Tambahkan bahan Anda" } },
  { slug: "crew", step: { en: "5. Add your crew", id: "5. Tambahkan crew Anda" } },
  { slug: "schedule", step: { en: "6. Set shifts and the schedule", id: "6. Atur shift dan jadwal" } },
];

/** `## Heading` → the id used for its anchor. */
export function headingAnchor(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export interface HelpHeading {
  id: string;
  text: string;
}

export function helpHeadings(body: string): HelpHeading[] {
  return body
    .split("\n")
    .filter((line) => line.startsWith("## "))
    .map((line) => {
      const text = line.slice(3).trim();
      return { id: headingAnchor(text), text };
    });
}

/** The body without its `# Title` line (the page renders the title itself). */
export function helpBodyWithoutTitle(body: string): string {
  return body.replace(/^# .*\n+/, "");
}

export function formatHelpTimestamp(iso: string, locale: HelpLocale): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return "";
  const tag = locale === "id" ? "id-ID" : "en-GB";
  const date = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(when);
  const time = new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(when);
  return `${date}, ${time} WIB`;
}

/** One article in one language, as the pages use it. */
export interface HelpArticleText {
  title: string;
  description: string;
  body: string;
}

/** An article with its text in both languages. */
export interface HelpArticle extends HelpArticleMeta {
  text: Record<HelpLocale, HelpArticleText>;
}

/** Words → matching articles, best first (title 10, description/heading 4, body 1; every word must match). */
export function searchHelpArticles(articles: HelpArticle[], query: string, locale: HelpLocale): HelpArticle[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return articles
    .map((article) => {
      const t = article.text[locale];
      const title = t.title.toLowerCase();
      const description = t.description.toLowerCase();
      const headings = helpHeadings(t.body).map((h) => h.text.toLowerCase()).join(" ");
      const body = t.body.toLowerCase();
      let score = 0;
      for (const word of words) {
        if (title.includes(word)) score += 10;
        else if (description.includes(word) || headings.includes(word)) score += 4;
        else if (body.includes(word)) score += 1;
        else return { article, score: 0 };
      }
      return { article, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.article);
}
