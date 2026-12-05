import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tenantAdminClient, anonClient, cleanup, isLocal, makeRole, makeUser, newCreated, seed, stamp } from "./_db";

// Who can read and write the HR tables straight through the API (row level
// security), and what the database itself refuses. Runs on local Supabase only.

const created = newCreated();
let admin: SupabaseClient;
let noperm: SupabaseClient; // signed in, no permissions at all
let reader: SupabaseClient; // employees:read only
let editor: SupabaseClient; // employees:edit only
let nopermId: string;

let employeeId: string;
let shiftId: string;
let attendanceId: string;
let runId: string;
let payslipId: string;
let candidateId: string;

// Throwaway crew join "today", so the payroll runs that hr-actions.test.ts makes
// for 1990 (in parallel with this file) never pick them up.
const JOINED = "2026-01-01";

// A period nobody will ever run for real.
const ANCHOR_YEAR = 1985;

describe.skipIf(!isLocal)("HR tables: row level security", () => {
  beforeAll(async () => {
    admin = await tenantAdminClient();
    const [nopermRole, readerRole, editorRole] = await Promise.all([
      makeRole(admin, created, "noperm", []),
      makeRole(admin, created, "reader", ["employees:read"]),
      makeRole(admin, created, "editor", ["employees:edit"]),
    ]);
    const [a, b, c] = await Promise.all([makeUser(admin, created, nopermRole), makeUser(admin, created, readerRole), makeUser(admin, created, editorRole)]);
    noperm = a.client;
    nopermId = a.id;
    reader = b.client;
    editor = c.client;

    shiftId = await seed(admin, created, "shifts", { name: `HR test shift ${stamp}`, start_time: "07:00", end_time: "16:00", break_minutes: 60 });
    employeeId = await seed(admin, created, "employees", { name: `HR test crew ${stamp}`, join_date: JOINED, basic_salary: 4_321_000, nik: "3171000000000001", bank_account_no: "1234567890" });
    attendanceId = await seed(admin, created, "attendance", { employee_id: employeeId, shift_id: shiftId, work_date: "1985-03-01", clock_in: "07:00", clock_out: "16:00" });
    runId = await seed(admin, created, "payroll_runs", { anchor_year: ANCHOR_YEAR, anchor_month: 2, period_start: "1985-02-21", period_end: "1985-03-20", payday: "1985-03-27", status: "draft" });
    payslipId = await seed(admin, created, "payslips", { run_id: runId, employee_id: employeeId, working_days: 24, present_days: 1, absent_days: 0, day_off_days: 4, overtime_hours: 0, earnings_total: 4_321_000, deductions_total: 0, thp: 4_321_000 });
    candidateId = await seed(admin, created, "candidates", { name: `HR test candidate ${stamp}`, whatsapp: "081200000000", stage: "applied" });
  });

  afterAll(async () => {
    if (admin) await cleanup(admin, created);
  });

  // ─── Writes ────────────────────────────────────────────────────────────────

  const inserts: [table: string, row: () => Record<string, unknown>][] = [
    ["employees", () => ({ name: `HR test intruder ${stamp}` })],
    ["attendance", () => ({ employee_id: employeeId, work_date: "1985-03-02", clock_in: "07:00" })],
    ["shifts", () => ({ name: `HR test intruder shift ${stamp}`, start_time: "07:00", end_time: "16:00" })],
    ["schedules", () => ({ employee_id: employeeId, work_date: "1985-03-02", shift_id: shiftId })],
    ["overtime_requests", () => ({ employee_id: employeeId, work_date: "1985-03-02", hours: 99, status: "approved" })],
    ["payroll_runs", () => ({ anchor_year: ANCHOR_YEAR, anchor_month: 5, period_start: "1985-05-21", period_end: "1985-06-20", payday: "1985-06-27" })],
    ["payslips", () => ({ run_id: runId, employee_id: employeeId, working_days: 1, present_days: 1, absent_days: 0, day_off_days: 0, overtime_hours: 0, earnings_total: 9e9, deductions_total: 0, thp: 9e9 })],
    ["payroll_adjustments", () => ({ employee_id: employeeId, anchor_year: ANCHOR_YEAR, anchor_month: 2, label: "Bonus", type: "earning", amount: 9e9 })],
    ["payroll_settings_versions", () => ({ effective_date: "1985-01-01", cutoff_start_day: 1, cutoff_end_day: 31, payday: 1, daily_allowance_by_attendance: true, deduct_absence_from_salary: false })],
    ["allowances", () => ({ name: `HR test intruder component ${stamp}`, type: "earning" })],
    ["departments", () => ({ name: `HR test intruder dept ${stamp}` })],
    ["candidates", () => ({ name: "Intruder", whatsapp: "0812", stage: "hired" })],
  ];

  for (const [who, client] of [["a user with no permissions", () => noperm], ["a user who can only read crew", () => reader], ["a signed-out visitor", () => anonClient()]] as const) {
    describe(`${who} cannot write`, () => {
      for (const [table, row] of inserts) {
        it(`insert into ${table}`, async () => {
          const { data, error } = await client().from(table).insert(row()).select("id");
          // Clean up if it got through, so a failure doesn't leave junk behind.
          for (const r of data ?? []) await admin.from(table).delete().eq("id", r.id);
          expect(error, `${table} insert went through`).not.toBeNull();
        });
      }

      it("update a crew's salary", async () => {
        const { data } = await client().from("employees").update({ basic_salary: 99_000_000 }).eq("id", employeeId).select("id");
        expect(data ?? []).toEqual([]);
        const { data: row } = await admin.from("employees").select("basic_salary").eq("id", employeeId).single();
        expect(Number(row!.basic_salary)).toBe(4_321_000);
      });

      it("change an attendance record", async () => {
        const { data } = await client().from("attendance").update({ clock_in: "05:00" }).eq("id", attendanceId).select("id");
        expect(data ?? []).toEqual([]);
        const { data: row } = await admin.from("attendance").select("clock_in").eq("id", attendanceId).single();
        expect(row!.clock_in).toBe("07:00:00");
      });

      it("finalize a payroll run or change a payslip", async () => {
        await client().from("payroll_runs").update({ status: "finalized" }).eq("id", runId);
        await client().from("payslips").update({ thp: 1 }).eq("id", payslipId);
        const { data: run } = await admin.from("payroll_runs").select("status").eq("id", runId).single();
        const { data: slip } = await admin.from("payslips").select("thp").eq("id", payslipId).single();
        expect(run!.status).toBe("draft");
        expect(Number(slip!.thp)).toBe(4_321_000);
      });

      it("delete crew, attendance, payslips or candidates", async () => {
        await client().from("payslips").delete().eq("id", payslipId);
        await client().from("attendance").delete().eq("id", attendanceId);
        await client().from("candidates").delete().eq("id", candidateId);
        await client().from("employees").delete().eq("id", employeeId);
        for (const [table, id] of [["payslips", payslipId], ["attendance", attendanceId], ["candidates", candidateId], ["employees", employeeId]]) {
          const { data } = await admin.from(table).select("id").eq("id", id).maybeSingle();
          expect(data, `${table} row was deleted`).not.toBeNull();
        }
      });
    });
  }

  it("a user cannot give themselves the admin role", async () => {
    await noperm.from("profiles").update({ role: "admin" }).eq("id", nopermId);
    const { data } = await admin.from("profiles").select("role").eq("id", nopermId).single();
    expect(data!.role).not.toBe("admin");
  });

  describe("a user who can edit crew", () => {
    it("can add and change attendance, schedules and overtime requests", async () => {
      const att = await editor.from("attendance").insert({ employee_id: employeeId, shift_id: shiftId, work_date: "1985-03-05", clock_in: "07:00" }).select("id").single();
      expect(att.error?.message).toBeUndefined();
      created.rows.push(["attendance", att.data!.id]);
      const upd = await editor.from("attendance").update({ clock_out: "16:00" }).eq("id", att.data!.id).select("clock_out").single();
      expect(upd.data?.clock_out).toBe("16:00:00");

      const sch = await editor.from("schedules").insert({ employee_id: employeeId, work_date: "1985-03-05", shift_id: shiftId }).select("id").single();
      expect(sch.error?.message).toBeUndefined();
      created.rows.push(["schedules", sch.data!.id]);

      const ot = await editor.from("overtime_requests").insert({ employee_id: employeeId, work_date: "1985-03-05", hours: 2, status: "pending" }).select("id").single();
      expect(ot.error?.message).toBeUndefined();
      created.rows.push(["overtime_requests", ot.data!.id]);
    });

    it("can update a crew record", async () => {
      const { data, error } = await editor.from("employees").update({ phone: "081299990000" }).eq("id", employeeId).select("phone").single();
      expect(error?.message).toBeUndefined();
      expect(data?.phone).toBe("081299990000");
    });
  });

  // ─── Reads ─────────────────────────────────────────────────────────────────

  describe("a signed-out visitor cannot read", () => {
    for (const table of ["employees", "attendance", "payslips", "payslip_lines", "payroll_runs", "candidates", "overtime_requests", "schedules"]) {
      it(table, async () => {
        const { data } = await anonClient().from(table).select("*").limit(5);
        expect(data ?? []).toEqual([]);
      });
    }
  });

  describe("a signed-in user with no HR permission", () => {
    for (const table of [
      "attendance", "schedules", "overtime_requests", "shifts", "attendance_settings", "overtime_compensations",
      "overtime_compensation_versions", "payroll_settings_versions", "payroll_component_versions", "allowances",
      "departments", "job_positions", "job_levels", "employment_statuses", "payroll_runs", "payroll_adjustments",
      "roster_patterns", "roster_shifts", "roster_pattern_logs", "schedule_logs", "job_openings", "candidate_comments", "candidate_events",
    ]) {
      it(`cannot read ${table}`, async () => {
        const { data } = await noperm.from(table).select("*").limit(3);
        expect(data ?? []).toEqual([]);
      });
    }

    it("cannot read other crew's salary, bank account or national ID", async () => {
      const { data } = await noperm.from("employees").select("basic_salary,bank_account_no,nik").eq("id", employeeId);
      expect(data ?? []).toEqual([]);
    });

    it("cannot read other crew's payslips", async () => {
      const { data } = await noperm.from("payslips").select("thp,earnings_total").eq("id", payslipId);
      expect(data ?? []).toEqual([]);
    });

    it("cannot read job candidates", async () => {
      const { data } = await noperm.from("candidates").select("name,whatsapp").eq("id", candidateId);
      expect(data ?? []).toEqual([]);
    });
  });
});

describe.skipIf(!isLocal)("HR tables: a crew reads only their own record and confirmed payslips", () => {
  const made = newCreated();
  let db: SupabaseClient;
  let me: SupabaseClient;
  let mine: string;
  let other: string;
  const slips: Record<string, string> = {};

  beforeAll(async () => {
    db = await tenantAdminClient();
    const role = await makeRole(db, made, "self", []);
    const user = await makeUser(db, made, role);
    me = user.client;
    mine = await seed(db, made, "employees", { name: `HR test self ${stamp}`, join_date: JOINED, user_id: user.id, basic_salary: 1_111_000 });
    other = await seed(db, made, "employees", { name: `HR test other ${stamp}`, join_date: JOINED, basic_salary: 2_222_000 });
    const run = (anchor_month: number, status: string) =>
      seed(db, made, "payroll_runs", { anchor_year: 1986, anchor_month, period_start: "1986-01-01", period_end: "1986-01-31", payday: "1986-01-31", status });
    const confirmed = await run(0, "finalized");
    const draft = await run(1, "draft");
    const slip = async (key: string, run_id: string, employee_id: string) => {
      slips[key] = await seed(db, made, "payslips", { run_id, employee_id, working_days: 1, present_days: 1, absent_days: 0, day_off_days: 0, overtime_hours: 0, earnings_total: 5, deductions_total: 0, thp: 5 });
      await seed(db, made, "payslip_lines", { payslip_id: slips[key], kind: "earning", label: "Basic salary", amount: 5, sort: 0 });
    };
    await slip("mineConfirmed", confirmed, mine);
    await slip("mineDraft", draft, mine);
    await slip("otherConfirmed", confirmed, other);
  });
  afterAll(async () => {
    if (db) await cleanup(db, made);
  });

  it("their own crew record, not anyone else's", async () => {
    const { data } = await me.from("employees").select("id,basic_salary").in("id", [mine, other]);
    expect(data).toEqual([{ id: mine, basic_salary: 1_111_000 }]);
  });

  it("their own confirmed payslip and its lines, not a draft and not a colleague's", async () => {
    const { data } = await me.from("payslips").select("id").in("id", Object.values(slips));
    expect(data).toEqual([{ id: slips.mineConfirmed }]);
    const { data: lines } = await me.from("payslip_lines").select("payslip_id").in("payslip_id", Object.values(slips));
    expect(lines).toEqual([{ payslip_id: slips.mineConfirmed }]);
  });

  it("their own attendance, schedule and overtime requests, not a colleague's", async () => {
    const shift = await seed(db, made, "shifts", { name: `HR test self shift ${stamp}`, start_time: "07:00", end_time: "16:00" });
    for (const employee_id of [mine, other]) {
      await seed(db, made, "attendance", { employee_id, shift_id: shift, work_date: "1986-01-02", clock_in: "07:00" });
      await seed(db, made, "schedules", { employee_id, shift_id: shift, work_date: "1986-01-02" });
      await seed(db, made, "overtime_requests", { employee_id, work_date: "1986-01-02", hours: 1 });
    }
    for (const table of ["attendance", "schedules", "overtime_requests"]) {
      const { data } = await me.from(table).select("employee_id").eq("work_date", "1986-01-02").in("employee_id", [mine, other]);
      expect(data, table).toEqual([{ employee_id: mine }]);
    }
  });

  it("the shifts and settings the crew app needs", async () => {
    for (const table of ["shifts", "attendance_settings", "payroll_settings_versions", "departments", "job_positions"]) {
      const { data } = await me.from(table).select("id").limit(1);
      expect(data, table).toHaveLength(1);
    }
  });

  it("confirmed payroll periods only, and no schedule patterns, logs or job openings", async () => {
    const { data: runs } = await me.from("payroll_runs").select("status").eq("anchor_year", 1986);
    expect(runs).toEqual([{ status: "finalized" }]);
    for (const table of ["roster_patterns", "roster_shifts", "schedule_logs", "job_openings", "payroll_adjustments", "candidates"]) {
      const { data } = await me.from(table).select("*").limit(1);
      expect(data ?? [], table).toEqual([]);
    }
  });

  it("cannot change their own salary or payslip", async () => {
    await me.from("employees").update({ basic_salary: 99_000_000 }).eq("id", mine);
    await me.from("payslips").update({ thp: 99_000_000 }).eq("id", slips.mineConfirmed);
    expect(Number((await db.from("employees").select("basic_salary").eq("id", mine).single()).data!.basic_salary)).toBe(1_111_000);
    expect(Number((await db.from("payslips").select("thp").eq("id", slips.mineConfirmed).single()).data!.thp)).toBe(5);
  });
});

describe.skipIf(!isLocal)("HR tables: what the database refuses", () => {
  const made = newCreated();
  let db: SupabaseClient;
  let emp: string;
  let shift: string;

  beforeAll(async () => {
    db = await tenantAdminClient();
    emp = await seed(db, made, "employees", { name: `HR test constraints ${stamp}`, join_date: JOINED });
    shift = await seed(db, made, "shifts", { name: `HR test constraints shift ${stamp}`, start_time: "07:00", end_time: "16:00" });
  });
  afterAll(async () => {
    if (db) await cleanup(db, made);
  });

  /** Insert, remember the row for cleanup, and return the error (null when it went in). */
  async function tryInsert(table: string, row: Record<string, unknown>) {
    const { data, error } = await db.from(table).insert(row).select("id").maybeSingle();
    if (data?.id) made.rows.push([table, data.id]);
    return error;
  }

  it("one schedule per crew per day", async () => {
    expect(await tryInsert("schedules", { employee_id: emp, work_date: "1985-04-01", shift_id: shift })).toBeNull();
    expect((await tryInsert("schedules", { employee_id: emp, work_date: "1985-04-01", shift_id: null }))?.code).toBe("23505");
  });

  it("one payroll run per period", async () => {
    const run = { anchor_year: 1985, anchor_month: 7, period_start: "1985-07-21", period_end: "1985-08-20", payday: "1985-08-27" };
    expect(await tryInsert("payroll_runs", run)).toBeNull();
    expect((await tryInsert("payroll_runs", run))?.code).toBe("23505");
  });

  it("one payslip per crew per run", async () => {
    const { data: run } = await db.from("payroll_runs").select("id").eq("anchor_year", 1985).eq("anchor_month", 7).single();
    const slip = { run_id: run!.id, employee_id: emp, working_days: 0, present_days: 0, absent_days: 0, day_off_days: 0, overtime_hours: 0, earnings_total: 0, deductions_total: 0, thp: 0 };
    expect(await tryInsert("payslips", slip)).toBeNull();
    expect((await tryInsert("payslips", slip))?.code).toBe("23505");
  });

  it("unique names for shifts, departments and payroll components", async () => {
    expect((await tryInsert("shifts", { name: `HR test constraints shift ${stamp}`, start_time: "08:00", end_time: "17:00" }))?.code).toBe("23505");
    expect(await tryInsert("departments", { name: `HR test dup ${stamp}` })).toBeNull();
    expect((await tryInsert("departments", { name: `HR test dup ${stamp}` }))?.code).toBe("23505");
    expect(await tryInsert("allowances", { name: `HR test dup ${stamp}`, type: "earning" })).toBeNull();
    expect((await tryInsert("allowances", { name: `HR test dup ${stamp}`, type: "deduction" }))?.code).toBe("23505");
  });

  it("only known values for status and type columns", async () => {
    expect((await tryInsert("overtime_requests", { employee_id: emp, work_date: "1985-04-01", hours: 1, status: "paid" }))?.code).toBe("23514");
    expect((await tryInsert("payroll_runs", { anchor_year: 1985, anchor_month: 9, period_start: "1985-09-21", period_end: "1985-10-20", payday: "1985-10-27", status: "locked" }))?.code).toBe("23514");
    expect((await tryInsert("employees", { name: "x", gender: "other" }))?.code).toBe("23514");
    expect((await tryInsert("employees", { name: "x", salary_unit: "hour" }))?.code).toBe("23514");
    expect((await tryInsert("allowances", { name: `HR test bad type ${stamp}`, type: "bonus" }))?.code).toBe("23514");
    expect((await tryInsert("candidates", { name: "x", whatsapp: "0812", stage: "shortlisted" }))?.code).toBe("23514");
  });

  it("attendance and overtime for a crew that does not exist", async () => {
    const ghost = "00000000-0000-4000-8000-000000000000";
    expect((await tryInsert("attendance", { employee_id: ghost, work_date: "1985-04-01" }))?.code).toBe("23503");
    expect((await tryInsert("overtime_requests", { employee_id: ghost, work_date: "1985-04-01", hours: 1 }))?.code).toBe("23503");
    expect((await tryInsert("schedules", { employee_id: ghost, work_date: "1985-04-01" }))?.code).toBe("23503");
  });

  it("a date or time that does not exist", async () => {
    expect(await tryInsert("attendance", { employee_id: emp, work_date: "1985-02-30" })).not.toBeNull();
    expect(await tryInsert("attendance", { employee_id: emp, work_date: "1985-04-02", clock_in: "25:00" })).not.toBeNull();
  });

  it("a shift that is in use cannot be deleted from under its attendance", async () => {
    expect(await tryInsert("attendance", { employee_id: emp, shift_id: shift, work_date: "1985-04-03", clock_in: "07:00" })).toBeNull();
    const { error } = await db.from("shifts").delete().eq("id", shift);
    expect(error?.code).toBe("23503");
  });

  describe("value checks", () => {
    // The crew app relies on this: a crew who clocks out and back in on the same
    // shift (a split day, or a clock-out by mistake) gets a second record. The
    // back-office form refuses a duplicate itself; payroll counts the day once.
    it("two attendance records for the same crew, day and shift are allowed", async () => {
      const row = { employee_id: emp, shift_id: shift, work_date: "1985-04-10", clock_in: "07:00" };
      expect(await tryInsert("attendance", row)).toBeNull();
      expect(await tryInsert("attendance", { ...row, clock_in: "13:00" })).toBeNull();
    });

    it("negative overtime hours", async () => {
      expect(await tryInsert("overtime_requests", { employee_id: emp, work_date: "1985-04-10", hours: -5, status: "approved" })).not.toBeNull();
    });

    it("a negative break or salary", async () => {
      expect(await tryInsert("attendance", { employee_id: emp, work_date: "1985-04-11", break_minutes: -30 })).not.toBeNull();
      expect(await tryInsert("employees", { name: `HR test negative ${stamp}`, basic_salary: -1 })).not.toBeNull();
    });

    it("a cutoff day outside 1 to 31", async () => {
      expect(await tryInsert("payroll_settings_versions", { effective_date: "1985-01-02", cutoff_start_day: 40, cutoff_end_day: 39, payday: 0, daily_allowance_by_attendance: true, deduct_absence_from_salary: false })).not.toBeNull();
    });
  });
});
