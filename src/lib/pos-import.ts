/**
 * Sales import from any POS export. Pure (no I/O), shared by the import
 * dialog (preview) and the server action (which recomputes before saving).
 *
 *   rows ──groupReceipts(columns, options)──▶ PosReceipt[]   (what the file says)
 *        ──resolveReceipts(format, catalog)──▶ ResolvedReceipt[] (Machimoto products, prices)
 *        ──summarizeDays──▶ per-day totals for the preview
 *
 * Nothing here knows any particular POS: the store maps the columns once, and
 * that mapping (a format) is saved and recognised next time by its headers.
 */

// ─── Fields ───────────────────────────────────────────────────────────────────

export type PosField =
  | "receipt"
  | "date"
  | "time"
  | "status"
  | "product"
  | "variant"
  | "modifiers"
  | "qty"
  | "price"
  | "gross"
  | "discount"
  | "serviceCharge"
  | "tax"
  | "payment";

export type AmountField = "discount" | "serviceCharge" | "tax";

export const POS_FIELDS: { key: PosField; label: string; required?: boolean; help?: string; aliases: string[] }[] = [
  { key: "receipt", label: "Receipt number", required: true, aliases: ["receipt no", "receipt number", "receipt", "no struk", "nomor struk", "no. struk", "struk", "bill no", "bill number", "no bill", "invoice no", "invoice number", "invoice", "no nota", "nota", "order no", "order number", "order id", "transaction id", "transaction no", "no transaksi", "receipt id", "no", "#"] },
  { key: "date", label: "Date", required: true, aliases: ["sales date", "date", "tanggal", "transaction date", "tanggal transaksi", "order date", "created date", "tgl"] },
  { key: "time", label: "Time", aliases: ["sales time", "time", "jam", "waktu", "transaction time", "order time"] },
  { key: "status", label: "Status", help: "Which values to import is set below.", aliases: ["status", "payment status", "order status", "transaction status", "status pembayaran"] },
  { key: "product", label: "Product name", required: true, aliases: ["product name", "product", "item name", "item", "menu", "menu name", "nama produk", "produk", "nama menu", "nama item", "items"] },
  { key: "variant", label: "Variant", aliases: ["variant", "variant name", "varian", "nama varian"] },
  { key: "modifiers", label: "Modifiers", help: "Add-ons and options, separated by commas.", aliases: ["modifiers", "modifier", "add on", "add ons", "add-on", "add-ons", "options", "topping", "toppings", "catatan menu"] },
  { key: "qty", label: "Quantity", required: true, aliases: ["product qty", "qty", "quantity", "jumlah", "item qty", "kuantitas", "item quantity", "sold"] },
  { key: "price", label: "Unit price", help: "Unit price or line total is needed.", aliases: ["price", "unit price", "harga", "harga satuan", "item price", "selling price", "harga jual"] },
  { key: "gross", label: "Line total (gross)", help: "Qty × price with add-ons, before discount.", aliases: ["gross sales", "gross", "subtotal", "sub total", "line total", "total item", "penjualan kotor", "gross amount"] },
  { key: "discount", label: "Discount", aliases: ["total discount", "discount", "diskon", "potongan", "discount amount", "total diskon"] },
  { key: "serviceCharge", label: "Service charge", aliases: ["service charge", "service", "biaya layanan", "sc", "service fee"] },
  { key: "tax", label: "Tax", aliases: ["total tax", "tax", "pajak", "pb1", "ppn", "tax amount", "total pajak"] },
  { key: "payment", label: "Payment method", aliases: ["payment method", "payment", "metode pembayaran", "pembayaran", "payment type", "tipe pembayaran", "cara bayar"] },
];

export const AMOUNT_FIELDS: AmountField[] = ["discount", "serviceCharge", "tax"];

export type DateFormat = "dmy" | "mdy" | "ymd";

export type PosColumns = Partial<Record<PosField, string>>;

export type PosOptions = {
  dateFormat: DateFormat;
  /** Status values imported (when a Status column is mapped). */
  statuses: string[];
  /** Amount fields a POS repeats on every row of a receipt: taken once, not summed. */
  once: AmountField[];
};

/** A POS product to be created as an archived product on import. */
export const NEW_PRODUCT = "__new__";

export type ProductTarget = { productId: string | null; variantId: string | null };
export type ModifierTarget = { kind: "ignore" } | { kind: "addon"; productId: string } | { kind: "variant"; value: string };

export type PosFormat = {
  name: string;
  columns: PosColumns;
  options: PosOptions;
  products: Record<string, ProductTarget>;
  modifiers: Record<string, ModifierTarget>;
  /** POS payment name → payment method name, or null for no payment (complimentary). */
  payments: Record<string, string | null>;
};

// ─── Reading cells ────────────────────────────────────────────────────────────

/** A CSV file (comma, semicolon or tab separated, quoted cells, newlines in quotes). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLines = src.split(/\r?\n/).slice(0, 20).join("\n");
  const count = (c: string) => firstLines.split(c).length - 1;
  const sep = [",", ";", "\t"].reduce((a, b) => (count(b) > count(a) ? b : a), ",");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows;
}

export type SheetData = { headers: string[]; rows: string[][] };

/**
 * The header row and the data under it. Exports often start with a few lines
 * about the report (period, location…): the header is the first row about as
 * wide as the widest row near the top.
 */
export function findHeader(raw: string[][]): SheetData | null {
  const filled = (r: string[]) => r.filter((c) => c.trim() !== "").length;
  const top = raw.slice(0, 50);
  const widest = Math.max(0, ...top.map(filled));
  if (widest === 0) return null;
  const at = top.findIndex((r) => filled(r) >= Math.max(2, Math.ceil(widest * 0.6)));
  if (at < 0) return null;
  const width = Math.max(...raw.slice(at).map((r) => r.length));
  const headers = Array.from({ length: width }, (_, i) => (raw[at][i] ?? "").trim() || `Column ${i + 1}`);
  // Two columns with the same title get a number so each can be told apart.
  const seen = new Map<string, number>();
  const unique = headers.map((h) => {
    const n = (seen.get(h) ?? 0) + 1;
    seen.set(h, n);
    return n > 1 ? `${h} (${n})` : h;
  });
  const rows = raw
    .slice(at + 1)
    .map((r) => unique.map((_, i) => (r[i] ?? "").trim()))
    .filter((r) => r.some((c) => c !== ""));
  return { headers: unique, rows };
}

/** An amount as POSes write it: 30000, 30.000, 30,000.00, Rp 30.000, (1.000), "-". */
export function parseAmount(raw: string | undefined): number {
  if (!raw) return 0;
  let s = raw.trim();
  if (!s || s === "-") return 0;
  const negative = /^\(.*\)$/.test(s) || /^-/.test(s.replace(/^rp\.?\s*/i, ""));
  s = s.replace(/[^0-9.,]/g, "");
  if (!s) return 0;
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  let n: number;
  if (lastDot >= 0 && lastComma >= 0) {
    // Both: the later one is the decimal mark.
    n = lastDot > lastComma ? Number(s.replace(/,/g, "")) : Number(s.replace(/\./g, "").replace(",", "."));
  } else {
    const mark = lastDot >= 0 ? "." : lastComma >= 0 ? "," : "";
    if (!mark) n = Number(s);
    else {
      const parts = s.split(mark);
      // 30.000 / 1.250.000: thousands. 12.5 / 30,50: decimals.
      const thousands = parts.length > 2 || (parts.length === 2 && parts[1].length === 3);
      n = thousands ? Number(parts.join("")) : Number(parts.join("."));
    }
  }
  if (!Number.isFinite(n)) return 0;
  return negative ? -n : n;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12,
};

/** A date cell as yyyy-mm-dd, or null. ISO dates are read as such whatever the format. */
export function parseDate(raw: string | undefined, format: DateFormat): string | null {
  if (!raw) return null;
  const s = raw.trim();
  const pad = (n: number) => String(n).padStart(2, "0");
  const out = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  };
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return out(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const [a, b, y] = [+m[1], +m[2], +m[3]];
    if (format === "mdy") return out(y, a, b);
    return out(y, b, a);
  }
  m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{2,4})/);
  if (m && MONTHS[m[2].toLowerCase()]) return out(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  return null;
}

/** Day/month or month/day, from the dates in the column (a day above 12 settles it). */
export function guessDateFormat(values: string[]): DateFormat {
  let dmy = 0;
  let mdy = 0;
  for (const v of values) {
    const m = v.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);
    if (!m) continue;
    if (+m[1] > 12) dmy++;
    if (+m[2] > 12) mdy++;
  }
  if (!dmy && !mdy && values.some((v) => /^\d{4}[-/.]/.test(v.trim()))) return "ymd";
  return mdy > dmy ? "mdy" : "dmy";
}

const norm = (s: string) => s.toLowerCase().replace(/[_.]+/g, " ").replace(/\s+/g, " ").trim();

/** Columns guessed from the headers: an exact alias first, then a header that contains one. */
export function guessColumns(headers: string[]): PosColumns {
  const out: PosColumns = {};
  const taken = new Set<string>();
  const lower = headers.map(norm);
  for (const pass of ["exact", "contains"] as const) {
    for (const f of POS_FIELDS) {
      if (out[f.key]) continue;
      for (const alias of f.aliases) {
        const i = lower.findIndex((h, idx) => !taken.has(headers[idx]) && (pass === "exact" ? h === alias : alias.length > 3 && h.includes(alias)));
        if (i >= 0) {
          out[f.key] = headers[i];
          taken.add(headers[i]);
          break;
        }
      }
    }
  }
  return out;
}

export function missingColumns(columns: PosColumns): string[] {
  const miss = POS_FIELDS.filter((f) => f.required && !columns[f.key]).map((f) => f.label);
  if (!columns.price && !columns.gross) miss.push("Unit price or Line total");
  return miss;
}

/** A saved format fits a file when every column it maps is in the file. */
export function formatFits(columns: PosColumns, headers: string[]): boolean {
  const have = new Set(headers);
  const used = Object.values(columns).filter(Boolean) as string[];
  return used.length > 0 && used.every((h) => have.has(h)) && missingColumns(columns).length === 0;
}

/** Status values that usually mean the sale went through. */
export function guessStatuses(values: string[]): string[] {
  const ok = values.filter((v) => /^(paid|lunas|completed?|selesai|success|sukses|closed|done|settled|berhasil)$/i.test(v.trim()));
  return ok.length ? ok : values.filter((v) => !/void|cancel|batal|refund|open|unpaid|pending|draft/i.test(v));
}

// ─── Receipts ─────────────────────────────────────────────────────────────────

export type PosLine = { name: string; variant: string; modifiers: string; qty: number; price: number; gross: number };

export type PosReceipt = {
  /** Number | date | time, with #2… when the same number shows again later in the file. */
  key: string;
  number: string;
  date: string | null;
  rawDate: string;
  status: string;
  payment: string;
  discount: number;
  serviceCharge: number;
  tax: number;
  lines: PosLine[];
};

/**
 * Rows to receipts. A row with a receipt number starts (or continues) that
 * receipt; a row without one belongs to the receipt above (exports often name
 * the receipt on its first row only). Amounts are summed over the rows, or
 * taken once for a field the POS repeats on every row.
 */
export function groupReceipts(data: SheetData, columns: PosColumns, options: PosOptions): PosReceipt[] {
  const col = (f: PosField) => (columns[f] ? data.headers.indexOf(columns[f]!) : -1);
  const c = Object.fromEntries(POS_FIELDS.map((f) => [f.key, col(f.key)])) as Record<PosField, number>;
  const get = (r: string[], f: PosField) => (c[f] >= 0 ? r[c[f]] ?? "" : "");
  const receipts: PosReceipt[] = [];
  const used = new Map<string, number>();
  let cur: PosReceipt | null = null;
  let curNumber = "";
  let curHead = { date: "", time: "", status: "" };
  const onceSeen = new Set<AmountField>();

  for (const r of data.rows) {
    const number = get(r, "receipt").trim();
    // A totals row (TOTAL, Grand total, Jumlah) at the end, or between days, isn't a receipt's.
    if (!number && !get(r, "product").trim() && r.some((cell) => /^(grand\s*)?(total|sub\s*total|jumlah|summary|ringkasan)\b/i.test(cell.trim()))) continue;
    if (/^(grand\s*)?(total|jumlah)$/i.test(number)) continue;
    // Same number again with another date, time or status is another receipt (a refund of it).
    const sameAgain =
      !!cur && number === curNumber &&
      (["date", "time", "status"] as const).every((f) => {
        const v = get(r, f).trim();
        return !v || v === curHead[f];
      });
    if (number && !sameAgain) {
      const rawDate = get(r, "date").trim();
      const date = parseDate(rawDate, options.dateFormat);
      const base = [number, date ?? rawDate, get(r, "time").trim()].join("|");
      const n = (used.get(base) ?? 0) + 1;
      used.set(base, n);
      cur = {
        key: n > 1 ? `${base}#${n}` : base,
        number,
        date,
        rawDate,
        status: get(r, "status").trim(),
        payment: get(r, "payment").trim(),
        discount: 0,
        serviceCharge: 0,
        tax: 0,
        lines: [],
      };
      curNumber = number;
      curHead = { date: rawDate, time: get(r, "time").trim(), status: get(r, "status").trim() };
      onceSeen.clear();
      receipts.push(cur);
    }
    if (!cur) continue; // rows before the first receipt
    if (!cur.status) cur.status = get(r, "status").trim();
    if (!cur.payment) cur.payment = get(r, "payment").trim();
    for (const f of AMOUNT_FIELDS) {
      const v = parseAmount(get(r, f));
      if (options.once.includes(f)) {
        if (!onceSeen.has(f) && v !== 0) { cur[f] = v; onceSeen.add(f); }
      } else cur[f] += v;
    }
    const name = get(r, "product").trim();
    if (!name) continue;
    const qty = parseAmount(get(r, "qty"));
    const price = c.price >= 0 ? parseAmount(get(r, "price")) : 0;
    const gross = c.gross >= 0 ? parseAmount(get(r, "gross")) : qty * price;
    cur.lines.push({
      name,
      variant: get(r, "variant").trim(),
      modifiers: get(r, "modifiers").trim(),
      qty,
      price: c.price >= 0 ? price : qty ? gross / qty : 0,
      gross,
    });
  }
  return receipts;
}

/** Amount fields that look repeated on every row of a receipt (same non-zero value on each). */
export function guessOnce(data: SheetData, columns: PosColumns): AmountField[] {
  const out: AmountField[] = [];
  const ri = columns.receipt ? data.headers.indexOf(columns.receipt) : -1;
  if (ri < 0) return out;
  for (const f of AMOUNT_FIELDS) {
    const fi = columns[f] ? data.headers.indexOf(columns[f]!) : -1;
    if (fi < 0) continue;
    const byReceipt = new Map<string, string[]>();
    let last = "";
    for (const r of data.rows) {
      const no = r[ri]?.trim() || last;
      last = no;
      if (!no) continue;
      byReceipt.set(no, [...(byReceipt.get(no) ?? []), r[fi] ?? ""]);
    }
    let repeated = 0;
    let multi = 0;
    for (const vals of byReceipt.values()) {
      if (vals.length < 2) continue;
      const nz = vals.map(parseAmount).filter((v) => v !== 0);
      if (!nz.length) continue;
      multi++;
      if (nz.length === vals.length && nz.every((v) => v === nz[0])) repeated++;
    }
    if (multi >= 2 && repeated / multi > 0.8) out.push(f);
  }
  return out;
}

/** Modifier text to parts: "2x Extra Shot, 1x ICED" → [{ name: "Extra Shot", count: 2 }, …]. */
export function splitModifiers(text: string): { name: string; count: number | null }[] {
  if (!text || text === "-") return [];
  return text
    .split(/[,;|]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      const m = t.match(/^(\d+)\s*[x×]\s*(.+)$/i);
      return m ? { name: m[2].trim(), count: Number(m[1]) } : { name: t, count: null };
    });
}

// ─── Catalog and resolving ────────────────────────────────────────────────────

export type CatalogProduct = {
  id: string;
  name: string;
  sellPrice: number | null;
  variantPriceEach: boolean;
  isAddon: boolean;
  status: string;
};
export type CatalogVariant = { id: string; productId: string; price: number | null; isActive: boolean; values: string[] };
export type PosCatalog = {
  products: CatalogProduct[];
  variants: CatalogVariant[];
  /** Price of an add-on on a product, when set (product_addons). */
  addonLinks: { addonId: string; productId: string; price: number | null }[];
  paymentMethods: string[];
};

export type ResolvedLine = { p: string; v: string | null; u: number; q: number };
export type ResolvedReceipt = {
  key: string;
  number: string;
  date: string;
  discount: number;
  sc: number;
  tax: number;
  method: string | null;
  lines: ResolvedLine[];
  /** Line totals as the POS has them, to check against. */
  posGross: number;
};

export type ResolveProblems = {
  /** Status values not imported, with receipt counts. */
  excludedStatuses: Record<string, number>;
  /** Receipts whose date can't be read. */
  badDates: string[];
  /** POS products with no match yet. */
  unmatchedProducts: string[];
  /** POS payment names with no match yet. */
  unmatchedPayments: string[];
  /** Products left out on purpose, with qty. */
  skippedProducts: Record<string, number>;
  /** "Product: POS name" lines whose variant isn't known. */
  noVariant: string[];
};

const lc = (s: string) => s.trim().toLowerCase();

export function receiptIncluded(r: PosReceipt, format: Pick<PosFormat, "columns" | "options">): boolean {
  if (!format.columns.status) return true;
  return format.options.statuses.includes(r.status);
}

/**
 * Receipts with Machimoto products, variants and prices. Per line: the
 * product from the name match; the variant from a modifier or the Variant
 * column (Iced, Large, Udon), else the match's default; add-on modifiers
 * become their own lines, priced from what the line cost above the POS unit
 * price (shared by each add-on's own price), the rest staying on the product
 * (a variant surcharge). A complimentary receipt (no payment) is a 100%
 * discount with no service charge or tax.
 */
export function resolveReceipts(receipts: PosReceipt[], format: PosFormat, catalog: PosCatalog): { receipts: ResolvedReceipt[]; problems: ResolveProblems } {
  const problems: ResolveProblems = { excludedStatuses: {}, badDates: [], unmatchedProducts: [], unmatchedPayments: [], skippedProducts: {}, noVariant: [] };
  const products = new Map(catalog.products.map((p) => [p.id, p]));
  const variantsOf = new Map<string, CatalogVariant[]>();
  for (const v of catalog.variants) if (v.isActive) variantsOf.set(v.productId, [...(variantsOf.get(v.productId) ?? []), v]);
  const variantById = new Map(catalog.variants.map((v) => [v.id, v]));
  const linkPrice = new Map(catalog.addonLinks.map((l) => [`${l.addonId}:${l.productId}`, l.price]));
  const unmatchedP = new Set<string>();
  const unmatchedPay = new Set<string>();
  const noVariant = new Set<string>();
  const out: ResolvedReceipt[] = [];

  for (const r of receipts) {
    if (!receiptIncluded(r, format)) {
      problems.excludedStatuses[r.status || "(blank)"] = (problems.excludedStatuses[r.status || "(blank)"] ?? 0) + 1;
      continue;
    }
    if (!r.date) { problems.badDates.push(r.number); continue; }
    let method: string | null = null;
    if (format.columns.payment) {
      if (!(r.payment in format.payments)) { unmatchedPay.add(r.payment); }
      else method = format.payments[r.payment];
    } else method = catalog.paymentMethods[0] ?? "Cash";

    const lines: ResolvedLine[] = [];
    let posGross = 0;
    for (const l of r.lines) {
      if (l.qty <= 0) continue;
      posGross += l.gross;
      const target = format.products[l.name];
      if (!target) { unmatchedP.add(l.name); continue; }
      if (!target.productId) { problems.skippedProducts[l.name] = (problems.skippedProducts[l.name] ?? 0) + l.qty; continue; }
      // Created on import (the server swaps in its id first): priced as the POS line.
      if (target.productId === NEW_PRODUCT) { lines.push({ p: `${NEW_PRODUCT}:${l.name}`, v: null, u: round2(l.gross / l.qty), q: l.qty }); continue; }
      const product = products.get(target.productId);
      if (!product) { unmatchedP.add(l.name); continue; }

      // Variant: what the line says (modifier or Variant column), else the default.
      const parts = splitModifiers(l.modifiers);
      const said = new Set<string>();
      if (l.variant) said.add(lc(l.variant));
      const addons: { id: string; count: number }[] = [];
      for (const part of parts) {
        const m = format.modifiers[part.name];
        if (m?.kind === "variant") said.add(lc(m.value));
        else if (m?.kind === "addon" && products.has(m.productId)) {
          const count = part.count == null ? l.qty : part.count < l.qty ? part.count * l.qty : part.count;
          addons.push({ id: m.productId, count });
        }
      }
      const options = variantsOf.get(product.id) ?? [];
      let variant: CatalogVariant | null = null;
      if (options.length) {
        const fallback = target.variantId ? variantById.get(target.variantId) ?? null : null;
        // Most values the line names; on a tie, the one closest to the default.
        let best = 0;
        for (const v of options) {
          const named = v.values.filter((x) => said.has(lc(x))).length;
          if (!named) continue;
          const score = named * 10 + (fallback ? v.values.filter((x) => fallback.values.includes(x)).length : 0);
          if (score > best) { best = score; variant = v; }
        }
        if (!variant) variant = fallback && fallback.productId === product.id ? fallback : null;
        if (!variant) { noVariant.add(`${product.name}: ${l.name}`); continue; }
      }

      const unitGross = l.gross / l.qty;
      const extra = Math.max(unitGross - l.price, 0);
      let surcharge = 0;
      if (variant && product.variantPriceEach && variant.price != null && product.sellPrice != null)
        surcharge = Math.min(Math.max(Number(variant.price) - Number(product.sellPrice), 0), extra);
      if (!addons.length) {
        lines.push({ p: product.id, v: variant?.id ?? null, u: round2(unitGross), q: l.qty });
        continue;
      }
      const main = round2(l.price + surcharge);
      lines.push({ p: product.id, v: variant?.id ?? null, u: main, q: l.qty });
      // What's left of the line goes to the add-ons, shared by their own prices.
      const left = l.gross - main * l.qty;
      const weights = addons.map((a) => {
        const lp = linkPrice.get(`${a.id}:${product.id}`);
        return Number(lp ?? products.get(a.id)?.sellPrice ?? 0) * a.count;
      });
      const totalW = weights.reduce((s, w) => s + w, 0);
      let given = 0;
      addons.forEach((a, i) => {
        const share = i === addons.length - 1 ? left - given : totalW ? (left * weights[i]) / totalW : left / addons.length;
        const u = round2(Math.max(share, 0) / a.count);
        given += u * a.count;
        lines.push({ p: a.id, v: null, u, q: a.count });
      });
    }

    let discount = r.discount;
    let sc = r.serviceCharge;
    let tax = r.tax;
    if (format.columns.payment && method === null && r.payment in format.payments) {
      const gross = lines.reduce((s, x) => s + x.u * x.q, 0);
      discount = gross;
      sc = 0;
      tax = 0;
    }
    out.push({ key: r.key, number: r.number, date: r.date, discount: round2(discount), sc: round2(sc), tax: round2(tax), method, lines, posGross });
  }
  problems.unmatchedProducts = [...unmatchedP];
  problems.unmatchedPayments = [...unmatchedPay];
  problems.noVariant = [...noVariant];
  return { receipts: out, problems };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const receiptGross = (r: ResolvedReceipt) => r.lines.reduce((s, l) => s + l.u * l.q, 0);
export const receiptTotal = (r: ResolvedReceipt) => receiptGross(r) - r.discount + r.sc + r.tax;

export type DaySummary = {
  date: string;
  receipts: number;
  skipped: number;
  gross: number;
  discount: number;
  serviceCharge: number;
  tax: number;
  total: number;
  posGross: number;
  payments: Record<string, number>;
};

/** Per-day totals of the receipts not imported yet (and how many were). */
export function summarizeDays(receipts: ResolvedReceipt[], imported: Set<string>): DaySummary[] {
  const days = new Map<string, DaySummary>();
  for (const r of receipts) {
    const d = days.get(r.date) ?? { date: r.date, receipts: 0, skipped: 0, gross: 0, discount: 0, serviceCharge: 0, tax: 0, total: 0, posGross: 0, payments: {} };
    days.set(r.date, d);
    if (imported.has(r.key)) { d.skipped++; continue; }
    d.receipts++;
    const g = receiptGross(r);
    d.gross += g;
    d.discount += r.discount;
    d.serviceCharge += r.sc;
    d.tax += r.tax;
    d.total += receiptTotal(r);
    d.posGross += r.posGross;
    if (r.method) d.payments[r.method] = (d.payments[r.method] ?? 0) + receiptTotal(r);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Matching suggestions ─────────────────────────────────────────────────────

const words = (s: string) => new Set(lc(s).replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean));

/** The catalog name closest to a POS name: same name, else most shared words (at least half). */
export function closestName<T extends { name: string }>(name: string, list: T[]): T | null {
  const exact = list.find((x) => lc(x.name) === lc(name));
  if (exact) return exact;
  const w = words(name);
  let best: T | null = null;
  let score = 0;
  for (const x of list) {
    const xw = words(x.name);
    const shared = [...w].filter((t) => xw.has(t)).length;
    const s = shared / Math.max(w.size, xw.size);
    if (s > score) { score = s; best = x; }
  }
  return score >= 0.5 ? best : null;
}

export function suggestProduct(name: string, catalog: PosCatalog): ProductTarget | null {
  const live = catalog.products.filter((p) => !p.isAddon);
  const hit = closestName(name, live.filter((p) => p.status !== "archived")) ?? closestName(name, live);
  if (!hit) return null;
  const vs = catalog.variants.filter((v) => v.productId === hit.id && v.isActive);
  return { productId: hit.id, variantId: vs[0]?.id ?? null };
}

export function suggestModifier(token: string, catalog: PosCatalog): ModifierTarget {
  const values = new Set(catalog.variants.flatMap((v) => v.values));
  const value = [...values].find((v) => lc(v) === lc(token));
  if (value) return { kind: "variant", value };
  const addon = catalog.products.find((p) => p.isAddon && (lc(p.name) === lc(token) || lc(p.name) === lc(`${token} (add-on)`)));
  if (addon) return { kind: "addon", productId: addon.id };
  return { kind: "ignore" };
}

export function suggestPayment(name: string, catalog: PosCatalog): string | null | undefined {
  if (/no payment|complimentary|compliment|\bfoc\b|free of charge|gratis/i.test(name)) return null;
  const hit = closestName(name, catalog.paymentMethods.map((m) => ({ name: m })));
  if (hit) return hit.name;
  // A method named inside the POS name (Runchise Online Ordering - QRIS → QRIS).
  const inside = catalog.paymentMethods.find((m) => lc(name).includes(lc(m)));
  return inside ?? undefined;
}

/** Distinct POS product names, modifiers and payment names in the receipts imported. */
export function distinctNames(receipts: PosReceipt[], format: Pick<PosFormat, "columns" | "options">) {
  const products = new Map<string, number>();
  const modifiers = new Map<string, number>();
  const payments = new Map<string, number>();
  for (const r of receipts) {
    if (!receiptIncluded(r, format)) continue;
    if (format.columns.payment) payments.set(r.payment, (payments.get(r.payment) ?? 0) + 1);
    for (const l of r.lines) {
      if (l.qty <= 0) continue;
      products.set(l.name, (products.get(l.name) ?? 0) + l.qty);
      for (const m of splitModifiers(l.modifiers)) modifiers.set(m.name, (modifiers.get(m.name) ?? 0) + l.qty);
    }
  }
  return { products, modifiers, payments };
}
