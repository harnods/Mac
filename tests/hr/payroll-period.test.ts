import { describe, expect, it } from "vitest";
import { currentPeriodAnchor, cutoffEndDay, payrollPeriod } from "../../src/lib/payroll";
import { ordinal } from "../../src/lib/payroll-settings";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const nextDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return iso(new Date(y, m - 1, d + 1));
};

describe("cutoffEndDay", () => {
  it("is the day before the start day", () => {
    expect(cutoffEndDay(21)).toBe(20);
    expect(cutoffEndDay(2)).toBe(1);
    expect(cutoffEndDay(31)).toBe(30);
  });
  it("is the end of the month when the period starts on the 1st", () => {
    expect(cutoffEndDay(1)).toBe(31);
  });
});

describe("payrollPeriod", () => {
  it("starts in the previous month when the cutoff crosses months", () => {
    expect(payrollPeriod(2026, 7, 21, 20)).toEqual({ start: "2026-07-21", end: "2026-08-20" });
  });

  it("crosses the year for a January period", () => {
    expect(payrollPeriod(2026, 0, 21, 20)).toEqual({ start: "2025-12-21", end: "2026-01-20" });
  });

  it("is the calendar month for a 1st to 31st cutoff, whatever the month length", () => {
    expect(payrollPeriod(2026, 0, 1, 31)).toEqual({ start: "2026-01-01", end: "2026-01-31" });
    expect(payrollPeriod(2026, 1, 1, 31)).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(payrollPeriod(2028, 1, 1, 31)).toEqual({ start: "2028-02-01", end: "2028-02-29" }); // leap year
    expect(payrollPeriod(2026, 3, 1, 31)).toEqual({ start: "2026-04-01", end: "2026-04-30" });
  });

  it("handles the shortest crossing cutoff (2nd to 1st)", () => {
    expect(payrollPeriod(2026, 2, 2, 1)).toEqual({ start: "2026-02-02", end: "2026-03-01" });
  });

  /** Every period for 2 years (2027 + leap 2028) must follow the last one with no gap and no overlap. */
  function gapsAndOverlaps(startDay: number): string[] {
    const endDay = cutoffEndDay(startDay);
    const problems: string[] = [];
    let prev = payrollPeriod(2027, 0, startDay, endDay);
    for (let i = 1; i < 24; i++) {
      const cur = payrollPeriod(2027, i, startDay, endDay);
      if (cur.start !== nextDay(prev.end)) problems.push(`${prev.start}..${prev.end} then ${cur.start}..${cur.end}`);
      prev = cur;
    }
    return problems;
  }

  it("periods follow on with no gap or overlap for start days 1 to 28", () => {
    for (let startDay = 1; startDay <= 28; startDay++) {
      expect(gapsAndOverlaps(startDay), `start day ${startDay}`).toEqual([]);
    }
  });

  // BUG: the settings form accepts a start day up to 31, but for 29, 30 and 31
  // the start is clamped to the short month's last day, which is also the
  // previous period's end day: that day is paid in two periods.
  // e.g. start 31: Jan 31..Feb 28, then Feb 28..Mar 30.
  it.fails("BUG: periods do not overlap for start days 29, 30 and 31", () => {
    for (const startDay of [29, 30, 31]) {
      expect(gapsAndOverlaps(startDay), `start day ${startDay}`).toEqual([]);
    }
  });
});

describe("currentPeriodAnchor", () => {
  it("ends this month up to the end day, next month after it", () => {
    expect(currentPeriodAnchor(new Date(2026, 7, 20), 21, 20)).toEqual({ year: 2026, month: 7 });
    expect(currentPeriodAnchor(new Date(2026, 7, 21), 21, 20)).toEqual({ year: 2026, month: 8 });
  });

  it("rolls into the next year in late December", () => {
    expect(currentPeriodAnchor(new Date(2026, 11, 21), 21, 20)).toEqual({ year: 2027, month: 0 });
    expect(currentPeriodAnchor(new Date(2026, 11, 20), 21, 20)).toEqual({ year: 2026, month: 11 });
  });

  it("is the calendar month for a 1st to 31st cutoff", () => {
    expect(currentPeriodAnchor(new Date(2026, 1, 28), 1, 31)).toEqual({ year: 2026, month: 1 });
    expect(currentPeriodAnchor(new Date(2026, 0, 1), 1, 31)).toEqual({ year: 2026, month: 0 });
  });

  /** Days of 2027 to 2028 that are NOT inside the period their anchor points to. */
  function daysOutsideOwnPeriod(startDay: number): string[] {
    const endDay = cutoffEndDay(startDay);
    const bad: string[] = [];
    for (let d = new Date(2027, 0, 1); d.getFullYear() < 2029; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const a = currentPeriodAnchor(d, startDay, endDay);
      const p = payrollPeriod(a.year, a.month, startDay, endDay);
      const day = iso(d);
      if (day < p.start || day > p.end) bad.push(day);
    }
    return bad;
  }

  it("every day falls inside the period of its own anchor (start days 1 to 28)", () => {
    for (let startDay = 1; startDay <= 28; startDay++) {
      expect(daysOutsideOwnPeriod(startDay), `start day ${startDay}`).toEqual([]);
    }
  });

  it("every day falls inside the period of its own anchor (start days 29 to 31)", () => {
    for (const startDay of [29, 30, 31]) {
      expect(daysOutsideOwnPeriod(startDay), `start day ${startDay}`).toEqual([]);
    }
  });
});

describe("ordinal", () => {
  it("adds the right suffix for every day of the month", () => {
    const expected: Record<number, string> = {
      1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 10: "10th", 11: "11th", 12: "12th", 13: "13th",
      20: "20th", 21: "21st", 22: "22nd", 23: "23rd", 24: "24th", 30: "30th", 31: "31st",
    };
    for (const [n, label] of Object.entries(expected)) expect(ordinal(Number(n))).toBe(label);
  });
});
