/**
 * Daily stock reconciliation math (Settings > Daily count formula).
 *
 *   expected closing = opening − sold ± each attribute of the formula
 *   variance         = counted − expected closing
 *
 * Opening and Sold are built in. The formula's attributes (Purchase, R&D,
 * Waste, ...) each add to or subtract from the expected closing; their
 * quantities are entered per item.
 *
 * Opening is the item's on hand when the count was created with that day's
 * sales added back (recording a sale already drew the stock down through the
 * recipe), so subtracting Sold here measures against the pre-sales baseline
 * rather than double-counting it.
 *
 * A negative variance means stock is missing beyond what the formula
 * accounts for (shrinkage); a positive variance means more was found.
 */

export type FormulaSign = "add" | "subtract";
export type FormulaAttribute = { key: string; label: string; sign: FormulaSign };
export type DailyCountFormula = {
  id: string;
  effective_date: string;
  attributes: FormulaAttribute[];
  created_at?: string;
  updated_at?: string;
};

export type DailyCountLine = {
  opening_qty: number;
  sold_qty: number;
  /** Attribute quantities by key. */
  adjustments: Record<string, number | null | undefined>;
};

export function expectedClosing(line: DailyCountLine, attributes: FormulaAttribute[]): number {
  let total = Number(line.opening_qty) - Number(line.sold_qty);
  for (const a of attributes) {
    const qty = Number(line.adjustments[a.key] ?? 0);
    total += a.sign === "add" ? qty : -qty;
  }
  return total;
}

export function varianceOf(line: DailyCountLine, attributes: FormulaAttribute[], counted: number | null): number | null {
  if (counted == null || !Number.isFinite(counted)) return null;
  return counted - expectedClosing(line, attributes);
}

/** "Expected closing = Opening − Sold + Purchase − R&D − Waste". */
export function formulaText(attributes: FormulaAttribute[]): string {
  return ["Expected closing = Opening − Sold", ...attributes.map((a) => `${a.sign === "add" ? "+" : "−"} ${a.label}`)].join(" ");
}

/** A url/storage-safe key for a new attribute, unique among `taken`. */
export function attributeKey(label: string, taken: string[]): string {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "attribute";
  let key = base;
  let n = 2;
  while (taken.includes(key)) key = `${base}_${n++}`;
  return key;
}

function addDays(iso: string, days: number) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

export type FormulaHistoryRow = { formula: DailyCountFormula; start: string; end: string | null; active: boolean };

/** Versions in date order with their period; Active = in effect on `today`. */
export function formulaHistory(formulas: DailyCountFormula[], today: string): FormulaHistoryRow[] {
  const sorted = [...formulas].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  return sorted.map((formula, i) => {
    const next = sorted[i + 1];
    const end = next ? addDays(next.effective_date, -1) : null;
    const active = today >= formula.effective_date && (end === null || today <= end);
    return { formula, start: formula.effective_date, end, active };
  });
}

/** The version in effect on `date` (latest effective ≤ date), else the earliest. */
export function formulaOn(formulas: DailyCountFormula[], date: string): DailyCountFormula | null {
  if (formulas.length === 0) return null;
  const sorted = [...formulas].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  return [...sorted].reverse().find((f) => f.effective_date <= date) ?? sorted[0];
}
