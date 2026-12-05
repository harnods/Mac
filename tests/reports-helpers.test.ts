import { describe, it, expect } from "vitest";
import { addDays, changePct, daysBetween, fetchAll, formatCost, periodRange, previousRange, reportRange } from "@/lib/reports";

describe("report helpers", () => {
  it("works out ranges and the period before", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-11-01", "2026-11-30")).toBe(30);
    expect(previousRange("2026-11-01", "2026-11-30")).toEqual({ from: "2026-10-02", to: "2026-10-31" });
    expect(reportRange({ from: "2026-01-01", to: "2026-01-31" })).toMatchObject({ from: "2026-01-01", to: "2026-01-31", period: "custom" });
    // A from after the to falls back to the 30 days up to `to`.
    expect(reportRange({ from: "2026-02-01", to: "2026-01-31" })).toMatchObject({ from: "2026-01-02", to: "2026-01-31" });
    // A preset wins over stale dates; a preset the report doesn't offer is ignored.
    expect(reportRange({ period: "last_year", from: "2026-01-01" }).period).toBe("last_year");
    expect(reportRange({ period: "today" }, "trend").period).toBe("last_3_months");
  });

  it("works out preset periods from today (weeks start on Monday)", () => {
    const today = "2026-12-05"; // a Saturday
    expect(periodRange("today", today)).toEqual({ from: "2026-12-05", to: "2026-12-05" });
    expect(periodRange("yesterday", today)).toEqual({ from: "2026-12-04", to: "2026-12-04" });
    expect(periodRange("this_week", today)).toEqual({ from: "2026-11-30", to: "2026-12-05" });
    expect(periodRange("last_week", today)).toEqual({ from: "2026-11-23", to: "2026-11-29" });
    expect(periodRange("this_month", today)).toEqual({ from: "2026-12-01", to: "2026-12-05" });
    expect(periodRange("last_month", today)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(periodRange("last_3_months", today)).toEqual({ from: "2026-10-01", to: "2026-12-05" });
    expect(periodRange("this_year", today)).toEqual({ from: "2026-01-01", to: "2026-12-05" });
    expect(periodRange("last_year", today)).toEqual({ from: "2025-01-01", to: "2025-12-31" });
    // January: last month is December of the year before.
    expect(periodRange("last_month", "2026-01-15")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });

  it("compares and formats", () => {
    expect(changePct(120, 100)).toBe(20);
    expect(changePct(5, 0)).toBeNull();
    expect(formatCost(12.5)).toBe("Rp12,5");
    expect(formatCost(12000)).toBe("Rp12.000");
  });

  it("reads every page of a query, 1,000 rows at a time", async () => {
    const rows = Array.from({ length: 2345 }, (_, i) => i);
    const calls: [number, number][] = [];
    const out = await fetchAll<number>((a, b) => {
      calls.push([a, b]);
      return Promise.resolve({ data: rows.slice(a, b + 1), error: null });
    });
    expect(out).toHaveLength(2345);
    expect(calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it("stops on an error", async () => {
    await expect(fetchAll(() => Promise.resolve({ data: null, error: { message: "boom" } }))).rejects.toThrow("boom");
  });
});
