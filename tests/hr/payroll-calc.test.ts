import { describe, expect, it } from "vitest";
import { computePayslip, type CalcAttendance, type ComponentMeta } from "../../src/lib/payroll-calc";

type Args = Parameters<typeof computePayslip>[0];

// 21 Jul to 20 Aug 2026: 31 days. At 6 working days a week that is
// round(31 × 6 / 7) = 27 working days and 4 days off.
const PERIOD = { start: "2026-07-21", end: "2026-08-20" };
const SHIFT = { name: "Bar - Shift 1", start_time: "07:00:00", end_time: "16:00:00" };

function calc(over: Partial<Args> & { salary?: number | null; perDay?: boolean; allowances?: Args["employee"]["allowances"] } = {}) {
  const { salary = 2_700_000, perDay = false, allowances = [], ...rest } = over;
  return computePayslip({
    period: PERIOD,
    employee: { basic_salary: salary, allowances, salary_per_day: perDay },
    attendance: [],
    overtimeEntries: [],
    settings: { deduct_absence_from_salary: true, working_days_per_week: 6 },
    overtime: null,
    components: {},
    ...rest,
  });
}

/** One attendance row. */
function day(work_date: string, clock_in: string | null = "07:00:00", clock_out: string | null = "16:00:00", shift: CalcAttendance["shift"] = SHIFT): CalcAttendance {
  return { work_date, clock_in, clock_out, break_minutes: 60, shift };
}

const line = (r: ReturnType<typeof computePayslip>, label: string) => r.lines.find((l) => l.label === label);

describe("computePayslip: days", () => {
  it("derives working days and days off from the working days per week", () => {
    const r = calc();
    expect(r.working_days).toBe(27);
    expect(r.day_off_days).toBe(4);
    expect(calc({ settings: { deduct_absence_from_salary: true, working_days_per_week: 7 } }).day_off_days).toBe(0);
    expect(calc({ settings: { deduct_absence_from_salary: true, working_days_per_week: 5 } }).working_days).toBe(22);
  });

  it("counts a present day once, however many records it has", () => {
    const r = calc({ attendance: [day("2026-07-21"), day("2026-07-21"), day("2026-07-22")] });
    expect(r.present_days).toBe(2);
  });

  it("counts absence only on an obligated day with neither punch", () => {
    const r = calc({
      attendance: [
        day("2026-07-21", null, null), // absent
        day("2026-07-22", null, null, { name: "Unpaid", start_time: null, end_time: null }), // absent
        day("2026-07-23", null, null, { name: "Day off", start_time: null, end_time: null }), // excused
        day("2026-07-24", null, null, { name: "No schedule", start_time: null, end_time: null }), // excused
        day("2026-07-25", null, null, null), // no shift: not an obligation
        day("2026-07-26", "07:00:00", null), // one punch: incomplete, not absent
        day("2026-07-27", null, "16:00:00"), // one punch: incomplete, not absent
      ],
    });
    expect(r.absent_days).toBe(2);
    expect(r.present_days).toBe(1);
  });

  it("does not count days with no record as absent", () => {
    expect(calc({ attendance: [day("2026-07-21")] }).absent_days).toBe(0);
  });
});

describe("computePayslip: basic salary", () => {
  it("pays the full monthly salary, whatever the attendance", () => {
    const r = calc({ salary: 3_100_000 });
    expect(r.lines).toEqual([{ kind: "earning", label: "Basic salary", detail: "Monthly", amount: 3_100_000 }]);
    expect(r.thp).toBe(3_100_000);
  });

  it("pays a per-day salary for present days only", () => {
    const r = calc({ salary: 150_000, perDay: true, attendance: [day("2026-07-21"), day("2026-07-22"), day("2026-07-23", null, null)] });
    expect(line(r, "Basic salary")?.amount).toBe(300_000); // 2 present, 1 absent
    expect(r.deductions_total).toBe(0); // absence is never deducted from a daily rate
  });

  it("pays nothing per day with no attendance", () => {
    expect(calc({ salary: 150_000, perDay: true }).thp).toBe(0);
  });

  it("treats a missing salary as zero", () => {
    const r = calc({ salary: null });
    expect(r.thp).toBe(0);
    expect(Number.isNaN(r.thp)).toBe(false);
  });

  it("prorates the monthly salary for a mid-period join or resignation", () => {
    const r = calc({ salary: 3_100_000, period: { start: "2026-08-11", end: "2026-08-20" }, fullPeriodDays: 31 });
    expect(line(r, "Basic salary")).toMatchObject({ amount: 1_000_000, detail: "Prorated 10/31 days" });
    expect(r.working_days).toBe(9); // round(10 × 6 / 7)
  });

  it("rounds a prorated salary to a whole rupiah", () => {
    const r = calc({ salary: 1_000_000, period: { start: "2026-08-11", end: "2026-08-20" }, fullPeriodDays: 31 });
    expect(line(r, "Basic salary")?.amount).toBe(322_581);
  });

  it("does not prorate when the effective period is the full period", () => {
    expect(calc({ salary: 3_100_000, fullPeriodDays: 31 }).thp).toBe(3_100_000);
  });

  it("pays one day of salary for a one-day tenure", () => {
    const r = calc({ salary: 3_100_000, period: { start: "2026-08-20", end: "2026-08-20" }, fullPeriodDays: 31 });
    expect(line(r, "Basic salary")?.amount).toBe(100_000);
    expect(r.working_days).toBe(1);
  });
});

describe("computePayslip: absence deduction", () => {
  const absent = [day("2026-07-21", null, null), day("2026-07-22", null, null)];

  it("deducts salary ÷ working days per absent day", () => {
    const r = calc({ attendance: absent });
    expect(line(r, "Absence deduction")?.amount).toBe(200_000);
    expect(r.thp).toBe(2_500_000);
  });

  it("is off when the setting is off", () => {
    const r = calc({ attendance: absent, settings: { deduct_absence_from_salary: false, working_days_per_week: 6 } });
    expect(line(r, "Absence deduction")).toBeUndefined();
    expect(r.absent_days).toBe(2);
  });

  it("uses the prorated salary as the base", () => {
    const r = calc({
      salary: 3_100_000,
      period: { start: "2026-08-11", end: "2026-08-20" },
      fullPeriodDays: 31,
      attendance: [day("2026-08-12", null, null)],
    });
    expect(line(r, "Absence deduction")?.amount).toBe(111_111); // 1.000.000 ÷ 9
  });

  it("the deduction never exceeds the basic salary (take-home pay is not negative)", () => {
    const dates = Array.from({ length: 26 }, (_, i) => `2026-07-${String(21 + i).padStart(2, "0")}`).map((d) => (d > "2026-07-31" ? `2026-08-${String(Number(d.slice(8)) - 31).padStart(2, "0")}` : d));
    const r = calc({ attendance: dates.map((d) => day(d, null, null)), settings: { deduct_absence_from_salary: true, working_days_per_week: 5 } });
    expect(r.absent_days).toBe(26);
    expect(r.thp).toBeGreaterThanOrEqual(0);
  });

  it("absences after the last day are not deducted", () => {
    const r = calc({
      salary: 3_100_000,
      period: { start: "2026-07-21", end: "2026-07-25" }, // last day 25 Jul
      fullPeriodDays: 31,
      attendance: [day("2026-07-28", null, null), day("2026-07-29", null, null), day("2026-07-30", null, null)],
    });
    expect(r.absent_days).toBe(0);
    expect(r.deductions_total).toBe(0);
  });

  it("attendance before the join date is not counted as present", () => {
    const r = calc({
      salary: 150_000,
      perDay: true,
      period: { start: "2026-08-11", end: "2026-08-20" }, // joined 11 Aug
      fullPeriodDays: 31,
      attendance: [day("2026-07-22"), day("2026-08-12")],
    });
    expect(r.present_days).toBe(1);
  });
});

describe("computePayslip: overtime", () => {
  const overtime = { amount_per_hour: 20_000, cap_hours: false, max_hours_per_day: 0 };
  const hours = (entries: { work_date: string; hours: number }[], ot: Args["overtime"] = overtime) =>
    calc({ overtimeEntries: entries, overtime: ot }).overtime_hours;

  it("rounds each day to whole hours: over 30 minutes up, 30 or less down", () => {
    expect(hours([{ work_date: "2026-07-21", hours: 1.5 }])).toBe(1);
    expect(hours([{ work_date: "2026-07-21", hours: 1.52 }])).toBe(2); // 91 minutes
    expect(hours([{ work_date: "2026-07-21", hours: 0.5 }])).toBe(0);
    expect(hours([{ work_date: "2026-07-21", hours: 0.52 }])).toBe(1);
    expect(hours([{ work_date: "2026-07-21", hours: 2 }])).toBe(2);
  });

  it("sums the requests of one day before rounding", () => {
    expect(hours([{ work_date: "2026-07-21", hours: 1 }, { work_date: "2026-07-21", hours: 1.6 }])).toBe(3); // 2h36
    expect(hours([{ work_date: "2026-07-21", hours: 0.4 }, { work_date: "2026-07-21", hours: 0.4 }])).toBe(1); // 48 min
  });

  it("rounds each day on its own", () => {
    expect(hours([{ work_date: "2026-07-21", hours: 0.4 }, { work_date: "2026-07-22", hours: 0.4 }])).toBe(0);
  });

  it("caps each day when the cap is on", () => {
    const capped = { amount_per_hour: 20_000, cap_hours: true, max_hours_per_day: 2 };
    expect(hours([{ work_date: "2026-07-21", hours: 5 }, { work_date: "2026-07-22", hours: 1 }], capped)).toBe(3);
  });

  it("ignores the max hours when the cap is off", () => {
    expect(hours([{ work_date: "2026-07-21", hours: 5 }], { amount_per_hour: 20_000, cap_hours: false, max_hours_per_day: 2 })).toBe(5);
  });

  it("pays nothing with no overtime setting for the crew", () => {
    const r = calc({ overtimeEntries: [{ work_date: "2026-07-21", hours: 3 }], overtime: null });
    expect(r.overtime_hours).toBe(0);
    expect(line(r, "Overtime")).toBeUndefined();
  });

  it("adds an Overtime earning of hours × rate", () => {
    const r = calc({ overtimeEntries: [{ work_date: "2026-07-21", hours: 3 }], overtime });
    expect(line(r, "Overtime")).toMatchObject({ kind: "earning", amount: 60_000 });
    expect(r.thp).toBe(2_760_000);
  });

  it("has no Overtime line for zero hours", () => {
    const r = calc({ overtimeEntries: [{ work_date: "2026-07-21", hours: 0.2 }], overtime });
    expect(line(r, "Overtime")).toBeUndefined();
  });

  it("counts a request with no hours as zero", () => {
    const r = calc({ overtimeEntries: [{ work_date: "2026-07-21", hours: null as unknown as number }, { work_date: "2026-07-22", hours: 2 }], overtime });
    expect(r.overtime_hours).toBe(2);
  });

  it("a negative request does not reduce the overtime hours", () => {
    const r = calc({ overtimeEntries: [{ work_date: "2026-07-21", hours: 2 }, { work_date: "2026-07-22", hours: -3 }], overtime });
    expect(r.overtime_hours).toBe(2);
  });

  it("overtime outside the effective period is not paid", () => {
    const r = calc({ overtimeEntries: [{ work_date: "2026-09-01", hours: 3 }], overtime });
    expect(r.overtime_hours).toBe(0);
  });
});

describe("computePayslip: payroll components", () => {
  const components: Record<string, ComponentMeta> = {
    meal: { name: "Meal allowance", type: "earning" },
    bpjs: { name: "BPJS", type: "deduction" },
    late: { name: "Late penalty", type: "deduction", formula: { basis: "late_days", rate: 25_000 } },
    nopunch: { name: "Incomplete punch", type: "deduction", formula: { basis: "incomplete_days", rate: 10_000 } },
    noin: { name: "No clock-in", type: "deduction", formula: { basis: "missing_clock_in_days", rate: 1 } },
    noout: { name: "No clock-out", type: "deduction", formula: { basis: "missing_clock_out_days", rate: 1 } },
    bonus: { name: "Attendance bonus", type: "earning", formula: { basis: "present_days", rate: 5_000 } },
  };
  const three = [day("2026-07-21"), day("2026-07-22"), day("2026-07-23")];

  it("pays a monthly component in full", () => {
    const r = calc({ components, allowances: [{ allowance_id: "meal", amount: 300_000 }] });
    expect(line(r, "Meal allowance")).toEqual({ kind: "earning", label: "Meal allowance", detail: null, amount: 300_000 });
  });

  it("prorates a monthly component with the salary", () => {
    const r = calc({ components, allowances: [{ allowance_id: "meal", amount: 310_000 }], period: { start: "2026-08-11", end: "2026-08-20" }, fullPeriodDays: 31 });
    expect(line(r, "Meal allowance")).toMatchObject({ amount: 100_000, detail: "Prorated 10/31 days" });
  });

  it("pays a per-day component on working days, or on attended days", () => {
    const perWorking = calc({ components, attendance: three, allowances: [{ allowance_id: "meal", amount: 10_000, rate_unit: "day" }] });
    expect(line(perWorking, "Meal allowance")?.amount).toBe(270_000);
    const perAttended = calc({ components, attendance: three, allowances: [{ allowance_id: "meal", amount: 10_000, rate_unit: "day", per_attendance: true }] });
    expect(line(perAttended, "Meal allowance")?.amount).toBe(30_000);
  });

  it("pays a per-week component for the weeks in the period, at least one", () => {
    const full = calc({ components, allowances: [{ allowance_id: "meal", amount: 50_000, rate_unit: "week" }] });
    expect(line(full, "Meal allowance")?.amount).toBe(200_000); // round(31 / 7) = 4
    const short = calc({ components, allowances: [{ allowance_id: "meal", amount: 50_000, rate_unit: "week" }], period: { start: "2026-08-19", end: "2026-08-20" }, fullPeriodDays: 31 });
    expect(line(short, "Meal allowance")?.amount).toBe(50_000);
  });

  it("puts a deduction component under deductions", () => {
    const r = calc({ components, allowances: [{ allowance_id: "bpjs", amount: 100_000 }] });
    expect(r.deductions_total).toBe(100_000);
    expect(r.earnings_total).toBe(2_700_000);
    expect(r.thp).toBe(2_600_000);
  });

  it("skips a component that no longer exists, and a zero amount", () => {
    const r = calc({ components, allowances: [{ allowance_id: "gone", amount: 999 }, { allowance_id: "meal", amount: 0 }] });
    expect(r.lines).toHaveLength(1);
  });

  it("computes a formula component from attendance, ignoring the crew's own amount", () => {
    const r = calc({
      components,
      attendance: [day("2026-07-21", "07:01:00"), day("2026-07-22", "07:30:00"), day("2026-07-23")],
      allowances: [{ allowance_id: "late", amount: 999_999 }],
    });
    expect(line(r, "Late penalty")).toMatchObject({ kind: "deduction", amount: 50_000, detail: "2 late day(s) × Rp 25.000" });
  });

  it("leaves out a formula component that comes to zero", () => {
    const r = calc({ components, attendance: three, allowances: [{ allowance_id: "late", amount: 0 }] });
    expect(line(r, "Late penalty")).toBeUndefined();
  });

  it("applies the late grace, in both directions", () => {
    const att = [day("2026-07-21", "07:05:00"), day("2026-07-22", "06:55:00")];
    const lateDays = (settings: Args["settings"]) =>
      Number(line(calc({ components, attendance: att, allowances: [{ allowance_id: "late", amount: 0 }], settings }), "Late penalty")?.amount ?? 0) / 25_000;
    expect(lateDays({ deduct_absence_from_salary: true, working_days_per_week: 6 })).toBe(1);
    expect(lateDays({ deduct_absence_from_salary: true, working_days_per_week: 6, late_grace_minutes: 10, late_tolerance_direction: "after" })).toBe(0);
    expect(lateDays({ deduct_absence_from_salary: true, working_days_per_week: 6, late_grace_minutes: 10, late_tolerance_direction: "before" })).toBe(2);
  });

  it("does not call a day late when its shift has no start time", () => {
    const r = calc({ components, attendance: [day("2026-07-21", "13:00:00", "14:00:00", { name: "Day off", start_time: null, end_time: null })], allowances: [{ allowance_id: "late", amount: 0 }] });
    expect(line(r, "Late penalty")).toBeUndefined();
  });

  it("separates missing clock-in, missing clock-out and full absence", () => {
    const r = calc({
      components,
      attendance: [
        day("2026-07-21", null, "16:00:00"), // no clock-in
        day("2026-07-22", "07:00:00", null), // no clock-out
        day("2026-07-23", "07:00:00", null), // no clock-out
        day("2026-07-24", null, null), // absent: not an incomplete day
      ],
      allowances: [
        { allowance_id: "nopunch", amount: 0 },
        { allowance_id: "noin", amount: 0 },
        { allowance_id: "noout", amount: 0 },
      ],
    });
    expect(line(r, "Incomplete punch")?.amount).toBe(30_000);
    expect(line(r, "No clock-in")?.amount).toBe(1);
    expect(line(r, "No clock-out")?.amount).toBe(2);
    expect(line(r, "Absence deduction")?.amount).toBe(100_000); // deducted once, not twice
  });

  it("pays a present-days formula as an earning", () => {
    const r = calc({ components, attendance: three, allowances: [{ allowance_id: "bonus", amount: 0 }] });
    expect(line(r, "Attendance bonus")).toMatchObject({ kind: "earning", amount: 15_000 });
  });
});

describe("computePayslip: one-time adjustments", () => {
  const components: Record<string, ComponentMeta> = {
    late: { name: "Late penalty", type: "deduction", formula: { basis: "late_days", rate: 25_000 } },
  };

  it("adds a bonus and a deduction for this run only", () => {
    const r = calc({
      adjustments: [
        { label: "Bonus", type: "earning", amount: 500_000 },
        { label: "Uniform deposit", type: "deduction", amount: 150_000 },
      ],
    });
    expect(line(r, "Bonus")).toMatchObject({ kind: "earning", amount: 500_000, detail: "One-time" });
    expect(line(r, "Uniform deposit")).toMatchObject({ kind: "deduction", amount: 150_000 });
    expect(r.thp).toBe(2_700_000 + 500_000 - 150_000);
  });

  it("skips a zero amount", () => {
    expect(calc({ adjustments: [{ label: "Bonus", type: "earning", amount: 0 }] }).lines).toHaveLength(1);
  });

  it("computes a formula adjustment from attendance", () => {
    const r = calc({
      components,
      attendance: [day("2026-07-21", "08:00:00")],
      adjustments: [{ label: "Late penalty", type: "deduction", amount: 0, allowance_id: "late" }],
    });
    expect(line(r, "Late penalty")).toMatchObject({ amount: 25_000, detail: "One-time · 1 late day(s) × Rp 25.000" });
  });

  it("honours per-day and per-attendance on an adjustment", () => {
    const r = calc({
      attendance: [day("2026-07-21"), day("2026-07-22")],
      adjustments: [{ label: "Transport", type: "earning", amount: 10_000, rate_unit: "day", per_attendance: true }],
    });
    expect(line(r, "Transport")?.amount).toBe(20_000);
  });
});

describe("computePayslip: totals", () => {
  it("take-home pay is earnings minus deductions, and the lines add up", () => {
    const components: Record<string, ComponentMeta> = {
      meal: { name: "Meal allowance", type: "earning" },
      bpjs: { name: "BPJS", type: "deduction" },
    };
    const r = calc({
      components,
      attendance: [day("2026-07-21"), day("2026-07-22", null, null)],
      allowances: [{ allowance_id: "meal", amount: 300_000 }, { allowance_id: "bpjs", amount: 100_000 }],
      overtimeEntries: [{ work_date: "2026-07-21", hours: 2 }],
      overtime: { amount_per_hour: 20_000, cap_hours: false, max_hours_per_day: 0 },
      adjustments: [{ label: "Bonus", type: "earning", amount: 50_000 }],
    });
    const sum = (kind: string) => r.lines.filter((l) => l.kind === kind).reduce((s, l) => s + l.amount, 0);
    expect(r.earnings_total).toBe(sum("earning"));
    expect(r.deductions_total).toBe(sum("deduction"));
    expect(r.thp).toBe(r.earnings_total - r.deductions_total);
    expect(r.earnings_total).toBe(2_700_000 + 40_000 + 300_000 + 50_000);
    expect(r.deductions_total).toBe(100_000 + 100_000);
    for (const l of r.lines) expect(Number.isInteger(l.amount)).toBe(true);
  });

  it("never divides by zero with no working days", () => {
    const r = calc({ attendance: [day("2026-07-21", null, null)], settings: { deduct_absence_from_salary: true, working_days_per_week: 0 } });
    expect(r.working_days).toBe(0);
    expect(Number.isFinite(r.thp)).toBe(true);
  });
});

describe("computePayslip: time off", () => {
  it("counts an unpaid leave day as an absence, and a paid one as nothing", () => {
    const r = calc({
      leaveDays: [
        { date: "2026-07-21", paid: false },
        { date: "2026-07-22", paid: true },
        { date: "2026-09-01", paid: false }, // outside the period
      ],
    });
    expect(r.absent_days).toBe(1);
    expect(line(r, "Basic salary")?.amount).toBe(2_700_000);
  });

  it("does not count a no-show on a paid leave day as absent", () => {
    const r = calc({ attendance: [day("2026-07-22", null, null)], leaveDays: [{ date: "2026-07-22", paid: true }] });
    expect(r.absent_days).toBe(0);
  });

  it("ignores leave on a day the crew worked after all", () => {
    const r = calc({ attendance: [day("2026-07-21")], leaveDays: [{ date: "2026-07-21", paid: false }] });
    expect(r.absent_days).toBe(0);
    expect(r.present_days).toBe(1);
  });

  it("pays a daily salary for paid leave days, not unpaid ones", () => {
    const r = calc({
      salary: 100_000,
      perDay: true,
      attendance: [day("2026-07-21"), day("2026-07-22")],
      leaveDays: [
        { date: "2026-07-23", paid: true },
        { date: "2026-07-24", paid: true },
        { date: "2026-07-25", paid: false },
      ],
    });
    expect(line(r, "Basic salary")?.amount).toBe(400_000);
    expect(line(r, "Basic salary")?.detail).toContain("2 paid leave day(s)");
  });
});
