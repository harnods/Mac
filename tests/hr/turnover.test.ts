import { describe, expect, it } from "vitest";
import { formatPercent, leaversInYear, turnoverForYear, type TurnoverEmployee } from "../../src/lib/turnover";

const emp = (id: string, join_date: string | null, leave_date: string | null = null, active = true): TurnoverEmployee => ({
  id,
  name: id,
  department: null,
  join_date,
  leave_date,
  active,
});

const TODAY = "2026-08-15";

describe("turnoverForYear", () => {
  const crew = [
    emp("old", "2024-05-01"),
    emp("stays", "2026-03-15"),
    emp("left-june", "2025-01-10", "2026-06-10"),
    emp("in-and-out", "2026-04-05", "2026-04-20"), // joined and left in one month
    emp("inactive", "2025-02-01", null, false),
    emp("future", "2026-12-01"),
  ];

  it("stops at the current month for the current year", () => {
    const t = turnoverForYear(crew, 2026, TODAY);
    expect(t.months.map((m) => m.label)).toEqual(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]);
  });

  it("has all twelve months for a past year and none for a future year", () => {
    expect(turnoverForYear(crew, 2025, TODAY).months).toHaveLength(12);
    const future = turnoverForYear(crew, 2027, TODAY);
    expect(future.months).toEqual([]);
    expect(Number.isFinite(future.turnover)).toBe(true);
  });

  it("counts joiners and leavers in their month", () => {
    const { months } = turnoverForYear(crew, 2026, TODAY);
    const by = Object.fromEntries(months.map((m) => [m.label, m]));
    expect(by.Jan).toMatchObject({ start: 3, joined: 0, left: 0, end: 3 });
    expect(by.Mar).toMatchObject({ start: 3, joined: 1, left: 0, end: 4 });
    expect(by.Apr).toMatchObject({ start: 4, joined: 1, left: 1, end: 4 }); // in-and-out never shows in a headcount
    expect(by.Jun).toMatchObject({ start: 4, joined: 0, left: 1, end: 3 });
    expect(by.Jul).toMatchObject({ start: 3, joined: 0, left: 0, end: 3 });
  });

  it("is leavers over the average headcount, as a percent", () => {
    const { months } = turnoverForYear(crew, 2026, TODAY);
    expect(months.find((m) => m.label === "Jun")!.turnover).toBeCloseTo((1 / 3.5) * 100, 5);
    expect(months.find((m) => m.label === "Jan")!.turnover).toBe(0);
  });

  it("totals the year", () => {
    const t = turnoverForYear(crew, 2026, TODAY);
    expect(t.joined).toBe(3); // stays, in-and-out, future (joins in Dec)
    expect(t.left).toBe(2);
    expect(t.turnover).toBeCloseTo((2 / 3) * 100, 5); // headcount 3 on 1 Jan and 3 today
  });

  it("counts active crew as employed today and not marked inactive", () => {
    expect(turnoverForYear(crew, 2026, TODAY).activeNow).toBe(2); // old, stays
  });

  it("still counts someone as active on their last day", () => {
    expect(turnoverForYear([emp("a", "2026-01-01", TODAY)], 2026, TODAY).activeNow).toBe(1);
    expect(turnoverForYear([emp("a", "2026-01-01", "2026-08-14")], 2026, TODAY).activeNow).toBe(0);
  });

  it("is zero, not NaN, with no crew", () => {
    const t = turnoverForYear([], 2026, TODAY);
    expect(t).toMatchObject({ activeNow: 0, joined: 0, left: 0, turnover: 0 });
    for (const m of t.months) expect(m.turnover).toBe(0);
  });

  it("is zero, not Infinity, when someone leaves a month with no headcount", () => {
    const t = turnoverForYear([emp("a", "2026-02-05", "2026-02-20")], 2026, TODAY);
    const feb = t.months.find((m) => m.label === "Feb")!;
    expect(feb).toMatchObject({ start: 0, joined: 1, left: 1, end: 0, turnover: 0 });
  });

  it("ignores crew without a join date in every headcount", () => {
    const t = turnoverForYear([emp("unknown", null)], 2026, TODAY);
    expect(t.activeNow).toBe(0);
    expect(t.months.every((m) => m.start === 0 && m.end === 0)).toBe(true);
  });

  it("handles February in a leap year", () => {
    const t = turnoverForYear([emp("a", "2028-02-29")], 2028, "2029-01-01");
    expect(t.months[1]).toMatchObject({ joined: 1, end: 1 });
  });
});

describe("leaversInYear", () => {
  it("lists the year's leavers, newest first", () => {
    const list = leaversInYear(
      [emp("a", "2020-01-01", "2026-01-01"), emp("b", "2020-01-01", "2026-12-31"), emp("c", "2020-01-01", "2025-12-31"), emp("d", "2020-01-01", "2027-01-01"), emp("e", "2020-01-01")],
      2026,
    );
    expect(list.map((e) => e.id)).toEqual(["b", "a"]);
  });
});

describe("formatPercent", () => {
  it("shows one decimal", () => {
    expect(formatPercent(0)).toBe("0.0%");
    expect(formatPercent(28.571)).toBe("28.6%");
    expect(formatPercent(100)).toBe("100.0%");
  });
});
