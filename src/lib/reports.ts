// Shared helpers for the Store reports: the date range from the URL, the
// period before it (for comparisons), and reading every row of a query (the
// API returns at most 1,000 rows a request).

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Today in Jakarta, as YYYY-MM-DD. */
export function todayJakarta(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** Days from `from` to `to`, both included. */
export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86400000) + 1;
}

export type PeriodKey =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "last_3_months"
  | "this_year"
  | "last_year"
  | "custom";

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: "Today",
  yesterday: "Yesterday",
  this_week: "This week",
  last_week: "Last week",
  this_month: "This month",
  last_month: "Last month",
  last_3_months: "Last 3 months",
  this_year: "This year",
  last_year: "Last year",
  custom: "Custom range",
};

/**
 * The periods each kind of report offers, and the one it opens on: daily
 * figures can be read for a single day; a trend needs months; spend and loss
 * are read by week and up.
 */
export const PERIOD_SETS = {
  sales: { presets: ["today", "yesterday", "this_week", "last_week", "this_month", "last_month", "this_year", "last_year", "custom"], fallback: "this_month" },
  trend: { presets: ["this_month", "last_month", "last_3_months", "this_year", "last_year", "custom"], fallback: "last_3_months" },
  spend: { presets: ["this_week", "last_week", "this_month", "last_month", "this_year", "last_year", "custom"], fallback: "this_month" },
} as const satisfies Record<string, { presets: readonly PeriodKey[]; fallback: PeriodKey }>;
export type PeriodSet = keyof typeof PERIOD_SETS;

/** Monday = 0 … Sunday = 6 (weeks start on Monday). */
function weekdayIndex(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** The dates of a preset period, up to today for the current one. */
export function periodRange(key: Exclude<PeriodKey, "custom">, today = todayJakarta()): { from: string; to: string } {
  const [y, m] = today.split("-").map(Number);
  const monthStart = (yy: number, mm: number) => new Date(Date.UTC(yy, mm - 1, 1)).toISOString().slice(0, 10);
  switch (key) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const d = addDays(today, -1);
      return { from: d, to: d };
    }
    case "this_week":
      return { from: addDays(today, -weekdayIndex(today)), to: today };
    case "last_week": {
      const start = addDays(today, -weekdayIndex(today) - 7);
      return { from: start, to: addDays(start, 6) };
    }
    case "this_month":
      return { from: monthStart(y, m), to: today };
    case "last_month":
      return { from: monthStart(y, m - 1), to: addDays(monthStart(y, m), -1) };
    case "last_3_months":
      return { from: monthStart(y, m - 2), to: today };
    case "this_year":
      return { from: `${y}-01-01`, to: today };
    case "last_year":
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
  }
}

export type ReportPeriod = { from: string; to: string; period: PeriodKey; presets: readonly PeriodKey[] };

/**
 * The report's period from the URL: ?period= a preset (worked out from today,
 * so a saved link stays current), else ?from=&to= as a custom range, else the
 * report's default period.
 */
export function reportRange(sp: { from?: string; to?: string; period?: string }, set: PeriodSet = "sales"): ReportPeriod {
  const { presets, fallback } = PERIOD_SETS[set];
  const today = todayJakarta();
  const asked = presets.find((p) => p === sp.period);
  if (asked && asked !== "custom") return { ...periodRange(asked, today), period: asked, presets };
  const validFrom = sp.from && ISO.test(sp.from) ? sp.from : null;
  const validTo = sp.to && ISO.test(sp.to) ? sp.to : null;
  if (validFrom || validTo) {
    const to = validTo ?? today;
    const from = validFrom && validFrom <= to ? validFrom : addDays(to, -29);
    return { from, to, period: "custom", presets };
  }
  return { ...periodRange(fallback, today), period: fallback, presets };
}

/** The same number of days just before the range. */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const n = daysBetween(from, to);
  return { from: addDays(from, -n), to: addDays(from, -1) };
}

/** Change from `before` to `now` as a percentage, or null when there's nothing to compare. */
export function changePct(now: number, before: number): number | null {
  if (!before) return null;
  return ((now - before) / Math.abs(before)) * 100;
}

export function formatPct(value: number | null, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

/** "+12,4% vs previous period" for a figure's note. */
export function changeNote(now: number, before: number): string | undefined {
  const pct = changePct(now, before);
  if (pct == null) return undefined;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${formatPct(pct)} vs previous period`;
}

/** A unit cost, which can be under Rp1 (a gram of coffee): two decimals when small. */
export function formatCost(value: number): string {
  const digits = Math.abs(value) < 100 ? 2 : 0;
  const s = Math.abs(value).toLocaleString("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: digits });
  return `${value < 0 ? "-" : ""}Rp${s}`;
}

type Page = PromiseLike<{ data: unknown; error: { message: string } | null }>;

/**
 * Every row of a query, read 1,000 at a time. `page(from, to)` builds the
 * query for one slice (it must be ordered, so slices don't overlap).
 */
export async function fetchAll<T>(page: (from: number, to: number) => Page): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let start = 0; ; start += size) {
    const { data, error } = await page(start, start + size - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < size) return out;
  }
}

/** Split ids into chunks small enough for an `in (...)` filter in the URL. */
export function chunks<T>(list: T[], size = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
