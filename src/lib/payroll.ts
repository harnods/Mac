// Payroll cutoff period helpers. A period is identified by its END month:
// e.g. with cutoff 21→20, the "August 2026" period runs 21 Jul – 20 Aug 2026.

export type Period = { start: string; end: string }; // YYYY-MM-DD (inclusive)

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Build a YYYY-MM-DD string from a Date (local parts). */
function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The payroll period whose end falls in (endYear, endMonth) — endMonth 0-based.
 * If the cutoff crosses a month boundary (startDay > endDay), the start is in
 * the previous month; otherwise start and end sit in the same month.
 */
/** Clamp a day-of-month to the given month's length (e.g. 31 → 28 in Feb). */
function clampDay(year: number, month: number, day: number) {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDay));
}

/**
 * The cutoff end day for a start day: the day before it, so periods follow on
 * with no gap (start 1 → 31, i.e. the last day of the same month).
 */
export function cutoffEndDay(startDay: number): number {
  return startDay === 1 ? 31 : startDay - 1;
}

export function payrollPeriod(endYear: number, endMonth: number, startDay: number, endDay: number): Period {
  const startMonthOffset = startDay > endDay ? -1 : 0;
  const start = clampDay(endYear, endMonth + startMonthOffset, startDay);
  let end = clampDay(endYear, endMonth, endDay);
  // A cutoff that follows on (ends the day before it starts) ends the day
  // before the NEXT period starts. That matters for start days 29 to 31, which
  // clamp in short months: 31 Jan to 27 Feb, then 28 Feb to 30 Mar. Clamping
  // the end day on its own would put 28 Feb in both periods.
  if (startDay > endDay && endDay === startDay - 1) {
    const nextStart = clampDay(endYear, endMonth, startDay);
    end = new Date(nextStart.getFullYear(), nextStart.getMonth(), nextStart.getDate() - 1);
  }
  return { start: toISODate(start), end: toISODate(end) };
}

/** The end-month anchor {year, month} of the period that contains `today`. */
export function currentPeriodAnchor(today: Date, startDay: number, endDay: number): { year: number; month: number } {
  const crosses = startDay > endDay;
  // When the cutoff crosses months and today is past this month's period end,
  // the period ends next month; otherwise it ends this month.
  const thisMonthEnd = payrollPeriod(today.getFullYear(), today.getMonth(), startDay, endDay).end;
  const bumpMonth = crosses && toISODate(today) > thisMonthEnd ? 1 : 0;
  const anchor = new Date(today.getFullYear(), today.getMonth() + bumpMonth, 1);
  return { year: anchor.getFullYear(), month: anchor.getMonth() };
}
