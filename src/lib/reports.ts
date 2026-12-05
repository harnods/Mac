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

/** ?from= and ?to= when valid, else the last 30 days up to today. */
export function reportRange(sp: { from?: string; to?: string }, defaultDays = 30): { from: string; to: string } {
  const today = todayJakarta();
  const to = sp.to && ISO.test(sp.to) ? sp.to : today;
  const from = sp.from && ISO.test(sp.from) && sp.from <= to ? sp.from : addDays(to, -(defaultDays - 1));
  return { from, to };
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
