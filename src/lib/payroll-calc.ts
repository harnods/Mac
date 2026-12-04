// Pure payroll calculation for one crew over one cutoff period. Kept free of
// DB/Supabase so it's easy to reason about and test.

export type CalcLine = { kind: "earning" | "deduction"; label: string; detail: string | null; amount: number };

export type CalcAttendance = {
  work_date: string;
  clock_in: string | null;
  clock_out: string | null;
  break_minutes: number;
  shift: { name?: string | null; start_time: string | null; end_time: string | null } | null;
};

export type RateUnit = "day" | "week" | "month";

export type CalcAllowance = {
  allowance_id: string;
  amount: number;
  rate_unit?: RateUnit;
  per_attendance?: boolean;
};

export type CalcEmployee = {
  basic_salary: number | null;
  allowances: CalcAllowance[];
  /** Basic salary is quoted per day (paid × present days) rather than a monthly amount. */
  salary_per_day: boolean;
};

export type CalcSettings = {
  deduct_absence_from_salary: boolean;
  /** Working days per 7-day week (rest are day off). Drives the working-day entitlement. */
  working_days_per_week: number;
  /** Late grace, mirroring the attendance settings, used by formula variables. */
  late_grace_minutes?: number;
  late_tolerance_direction?: "before" | "after";
};

export type CalcOvertime = { amount_per_hour: number; cap_hours: boolean; max_hours_per_day: number } | null;

export type FormulaBasis =
  | "late_days" | "missing_clock_in_days" | "missing_clock_out_days" | "incomplete_days"
  | "absent_days" | "present_days" | "working_days" | "overtime_hours";

export const FORMULA_BASIS_LABELS: Record<FormulaBasis, string> = {
  late_days: "late day(s)",
  missing_clock_in_days: "missing clock-in day(s)",
  missing_clock_out_days: "missing clock-out day(s)",
  incomplete_days: "incomplete day(s)",
  absent_days: "absent day(s)",
  present_days: "present day(s)",
  working_days: "working day(s)",
  overtime_hours: "overtime hour(s)",
};

export type ComponentMeta = {
  name: string;
  type: "earning" | "deduction";
  formula?: { basis: FormulaBasis; rate: number } | null;
};

function toMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** Clock-in as minutes from the shift's day start. On an overnight shift
 *  (ends before it starts) a clock-in after midnight belongs to the next day. */
function clockInMinutes(clockIn: string, start: string, end: string | null): number {
  const m = toMin(clockIn);
  const overnight = !!end && toMin(end) < toMin(start);
  return overnight && m <= toMin(end!) ? m + 24 * 60 : m;
}

export type PayslipResult = {
  working_days: number;
  present_days: number;
  absent_days: number;
  day_off_days: number;
  overtime_hours: number;
  earnings_total: number;
  deductions_total: number;
  thp: number;
  lines: CalcLine[];
};

function daysInclusive(startISO: string, endISO: string): number {
  const [ys, ms, ds] = startISO.slice(0, 10).split("-").map(Number);
  const [ye, me, de] = endISO.slice(0, 10).split("-").map(Number);
  const a = Date.UTC(ys, ms - 1, ds);
  const b = Date.UTC(ye, me - 1, de);
  return Math.floor((b - a) / 86400000) + 1;
}

const round = (n: number) => Math.round(n);

export function computePayslip(args: {
  period: { start: string; end: string };
  /** Full period length (calendar days) before tenure clamping. When the
   *  effective period is shorter (mid-period join/resign), monthly amounts are
   *  prorated: effectiveDays / fullPeriodDays. */
  fullPeriodDays?: number;
  employee: CalcEmployee;
  attendance: CalcAttendance[];
  /** Approved overtime requests in the period (by request, not from attendance). */
  overtimeEntries: { work_date: string; hours: number }[];
  /**
   * Approved time off, one entry per day charged (rostered days off left out).
   * An unpaid day counts as an absence. A paid day changes nothing for a
   * monthly salary, and is paid like a day worked for a daily salary.
   */
  leaveDays?: { date: string; paid: boolean }[];
  settings: CalcSettings;
  overtime: CalcOvertime;
  components: Record<string, ComponentMeta>;
  /** One-time per-run components (bonus, deposit, …). May reference a payroll
   * component (formula → computed at run; else amount × rate unit / attendance). */
  adjustments?: {
    label: string;
    type: "earning" | "deduction";
    amount: number;
    allowance_id?: string | null;
    rate_unit?: RateUnit;
    per_attendance?: boolean;
  }[];
}): PayslipResult {
  const { period, fullPeriodDays: fullDays, employee, settings, overtime, components, adjustments } = args;
  // Only what falls inside the (tenure-clamped) period counts: a crew who
  // joined or left mid-period is not paid, or deducted, for days outside it.
  const inPeriod = (d: string) => d.slice(0, 10) >= period.start.slice(0, 10) && d.slice(0, 10) <= period.end.slice(0, 10);
  const attendance = args.attendance.filter((a) => inPeriod(a.work_date));
  const overtimeEntries = args.overtimeEntries.filter((e) => inPeriod(e.work_date));

  const periodDays = daysInclusive(period.start, period.end);
  const prorata = fullDays && fullDays > periodDays ? periodDays / fullDays : 1;

  // Working days come from the entitlement (e.g. 6 of every 7 days), so each
  // crew has the same working-day base regardless of which days they took off.
  // The remaining days are the day-off entitlement (~4 for a monthly period).
  const workingDays = Math.round((periodDays * settings.working_days_per_week) / 7);
  const dayOffDays = Math.max(0, periodDays - workingDays);

  // Present = distinct days actually clocked in.
  const presentDates = new Set(attendance.filter((a) => a.clock_in).map((a) => a.work_date));
  const presentDays = presentDates.size;
  // Absence is a FULL absence on an obligated day: a record whose shift is a
  // work obligation (a real shift or "Unpaid") with NEITHER a clock-in nor a
  // clock-out. Counting from actual records (not entitlement − present) means
  // future days with no record aren't wrongly counted as absent, and a day with
  // just one punch is "incomplete" (handled by the no-clock formula), not absent.
  const EXCUSED = new Set(["Day off", "No schedule"]);
  const absentDates = new Set<string>();
  for (const a of attendance) {
    if (!a.shift) continue; // no shift record → not an obligation
    if (a.shift.name && EXCUSED.has(a.shift.name)) continue; // excused day
    if (!a.clock_in && !a.clock_out) absentDates.add(a.work_date);
  }
  // Approved time off on days the crew didn't work after all.
  const leave = (args.leaveDays ?? []).filter((l) => inPeriod(l.date) && !presentDates.has(l.date.slice(0, 10)));
  const paidLeaveDates = new Set(leave.filter((l) => l.paid).map((l) => l.date.slice(0, 10)));
  for (const l of leave) {
    if (l.paid) absentDates.delete(l.date.slice(0, 10)); // on paid leave, not a no-show
    else absentDates.add(l.date.slice(0, 10));
  }
  const paidLeaveDays = paidLeaveDates.size;
  const absentDays = absentDates.size;

  // Overtime is by approved request. Sum per day, round each day up to whole
  // hours (a remainder over 30 min rounds up, ≤30 min rounds down), then cap
  // each day at the configured max hours (when the cap is on).
  let overtimeHours = 0;
  if (overtime) {
    const byDate = new Map<string, number>();
    for (const e of overtimeEntries) byDate.set(e.work_date, (byDate.get(e.work_date) ?? 0) + Math.max(0, e.hours || 0));
    for (const [, hrs] of byDate) {
      const mins = Math.round(hrs * 60);
      let dayHours = Math.floor(mins / 60) + (mins % 60 > 30 ? 1 : 0);
      if (overtime.cap_hours) dayHours = Math.min(dayHours, overtime.max_hours_per_day);
      overtimeHours += dayHours;
    }
  }

  // Attendance-derived variables available to component formulas.
  const lateOffset =
    settings.late_tolerance_direction === "before"
      ? -(settings.late_grace_minutes ?? 0)
      : settings.late_grace_minutes ?? 0;
  const lateDates = new Set<string>();
  const missingInDates = new Set<string>();
  const missingOutDates = new Set<string>();
  const incompleteDates = new Set<string>();
  for (const a of attendance) {
    const working = !!a.shift?.start_time;
    if (!working) continue;
    if (a.clock_in && a.shift?.start_time && clockInMinutes(a.clock_in, a.shift.start_time, a.shift.end_time) > toMin(a.shift.start_time) + lateOffset) {
      lateDates.add(a.work_date);
    }
    // A day missing BOTH punches is a full absence (handled by the absence
    // deduction) — it must NOT also count as an incomplete-punch day, or it
    // gets deducted twice. Only count days where the crew showed up but one
    // side of the punch is missing.
    const bothMissing = !a.clock_in && !a.clock_out;
    if (bothMissing) continue;
    if (!a.clock_in) missingInDates.add(a.work_date); // clocked out but never in
    if (a.clock_in && !a.clock_out) missingOutDates.add(a.work_date);
    if (!a.clock_in || !a.clock_out) incompleteDates.add(a.work_date);
  }
  const formulaVars: Record<FormulaBasis, number> = {
    late_days: lateDates.size,
    missing_clock_in_days: missingInDates.size,
    missing_clock_out_days: missingOutDates.size,
    incomplete_days: incompleteDates.size,
    absent_days: absentDays,
    present_days: presentDays,
    working_days: workingDays,
    overtime_hours: overtimeHours,
  };

  const basic = employee.basic_salary ?? 0;
  const lines: CalcLine[] = [];

  // Weeks in the period, for per-week components (rounded to the nearest week).
  const weeksInPeriod = Math.max(1, Math.round(periodDays / 7));

  // Compute the amount + breakdown for a non-formula component/adjustment,
  // honouring its rate unit (per day / week / month) and per-attendance flag.
  function amountFor(rate: number, unit: RateUnit, perAttendance: boolean): { amount: number; detail: string | null } {
    if (unit === "day") {
      const days = perAttendance ? presentDays : workingDays;
      return {
        amount: round(rate * days),
        detail: `${days} ${perAttendance ? "attended" : "working"} day(s) × Rp${rate.toLocaleString("id-ID")}`,
      };
    }
    if (unit === "week") {
      return {
        amount: round(rate * weeksInPeriod),
        detail: `${weeksInPeriod} week(s) × Rp${rate.toLocaleString("id-ID")}`,
      };
    }
    const amt = round(rate * prorata);
    const detail = prorata < 1 ? `Prorated ${periodDays}/${fullDays} days` : null;
    return { amount: amt, detail };
  }

  // ── Earnings ──────────────────────────────────────────────────────────────
  if (employee.salary_per_day) {
    const paidDays = presentDays + paidLeaveDays;
    const amount = round(basic * paidDays);
    const dayDetail = paidLeaveDays ? `${presentDays} day(s) + ${paidLeaveDays} paid leave day(s)` : `${presentDays} day(s)`;
    lines.push({ kind: "earning", label: "Basic salary", detail: `${dayDetail} × Rp${basic.toLocaleString("id-ID")}/day`, amount });
  } else {
    const prorated = round(basic * prorata);
    const detail = prorata < 1 ? `Prorated ${periodDays}/${fullDays} days` : "Monthly";
    lines.push({ kind: "earning", label: "Basic salary", detail, amount: prorated });
  }

  if (overtime && overtimeHours > 0) {
    lines.push({
      kind: "earning",
      label: "Overtime",
      detail: `${overtimeHours} hr(s) × Rp${overtime.amount_per_hour.toLocaleString("id-ID")}/hr`,
      amount: round(overtimeHours * overtime.amount_per_hour),
    });
  }

  // Per-employee components. Formula components compute from attendance vars
  // (with a breakdown); the rest use their fixed per-crew amount.
  for (const a of employee.allowances) {
    const meta = components[a.allowance_id];
    if (!meta) continue;
    if (meta.formula) {
      const value = formulaVars[meta.formula.basis] ?? 0;
      const amount = round(meta.formula.rate * value);
      if (amount === 0) continue;
      lines.push({
        kind: meta.type,
        label: meta.name,
        detail: `${value} ${FORMULA_BASIS_LABELS[meta.formula.basis]} × Rp${meta.formula.rate.toLocaleString("id-ID")}`,
        amount,
      });
    } else if (a.amount) {
      const { amount, detail } = amountFor(a.amount, a.rate_unit ?? "month", !!a.per_attendance);
      if (amount === 0) continue;
      lines.push({ kind: meta.type, label: meta.name, detail, amount });
    }
  }

  // ── Deductions ──────────────────────────────────────────────────────────────
  if (settings.deduct_absence_from_salary && !employee.salary_per_day && workingDays > 0 && absentDays > 0) {
    const salaryBase = round(basic * prorata);
    // Never more than the salary itself (absent on more days than the
    // working-day entitlement).
    const amount = Math.min(salaryBase, round((salaryBase / workingDays) * absentDays));
    lines.push({
      kind: "deduction",
      label: "Absence deduction",
      detail: `${absentDays} absent day(s) × (Rp${salaryBase.toLocaleString("id-ID")} ÷ ${workingDays})`,
      amount,
    });
  }

  // One-time adjustments for this run (bonus, uniform deposit, …). A formula
  // component computes from attendance; a non-formula one uses amount × unit.
  for (const adj of adjustments ?? []) {
    const meta = adj.allowance_id ? components[adj.allowance_id] : undefined;
    if (meta?.formula) {
      const value = formulaVars[meta.formula.basis] ?? 0;
      const amount = round(meta.formula.rate * value);
      if (amount === 0) continue;
      lines.push({
        kind: adj.type,
        label: adj.label,
        detail: `One-time · ${value} ${FORMULA_BASIS_LABELS[meta.formula.basis]} × Rp${meta.formula.rate.toLocaleString("id-ID")}`,
        amount,
      });
    } else {
      if (!adj.amount) continue;
      const { amount, detail } = amountFor(adj.amount, adj.rate_unit ?? "month", !!adj.per_attendance);
      if (amount === 0) continue;
      lines.push({ kind: adj.type, label: adj.label, detail: detail ? `One-time · ${detail}` : "One-time", amount });
    }
  }

  const earnings_total = lines.filter((l) => l.kind === "earning").reduce((s, l) => s + l.amount, 0);
  const deductions_total = lines.filter((l) => l.kind === "deduction").reduce((s, l) => s + l.amount, 0);

  return {
    working_days: workingDays,
    present_days: presentDays,
    absent_days: absentDays,
    day_off_days: dayOffDays,
    overtime_hours: overtimeHours,
    earnings_total,
    deductions_total,
    thp: earnings_total - deductions_total,
    lines,
  };
}
