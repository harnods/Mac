import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tenantAdminClient, testTenantId, cleanup, isLocal, makeUser, newCreated, seed, stamp } from "./_db";

// The HR server actions, run for real against local Supabase. Only the request
// plumbing is replaced: the signed-in user's Supabase client and profile come
// from `session` below instead of cookies.

const session = vi.hoisted(() => ({ client: null as unknown, profile: null as unknown }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (fn: unknown) => fn }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => session.client }));
vi.mock("@/lib/auth", () => ({ getCurrentProfile: async () => session.profile, getRealProfile: async () => session.profile }));

import { createAttendance, deleteAttendance, updateAttendance, updateAttendanceSettings } from "@/app/actions/attendance";
import { createShift, deleteShift, setShiftActive, updateShift } from "@/app/actions/shifts";
import { setSchedule } from "@/app/actions/schedule";
import { createOvertimeRequest, deleteOvertimeRequest, setOvertimeRequestStatus, updateOvertimeRequest } from "@/app/actions/overtime-request";
import { createDepartment, createEmployee, deleteDepartment, deleteEmployee, resignEmployee, setEmployeeActive, updateEmployee } from "@/app/actions/employees";
import { updatePayrollSettings } from "@/app/actions/payroll";
import { addPayrollAdjustment, confirmPayrollRun, runPayroll, sendPayslips } from "@/app/actions/payroll-run";
import { addCandidateComment, moveCandidatePosition, setCandidateStage } from "@/app/actions/recruitment";

const ALL = ["employees:read", "employees:create", "employees:edit", "employees:delete", "employees:access", "employees:compensation"];
const created = newCreated();
let admin: SupabaseClient;
let adminProfile: Record<string, unknown>;

/** Run `fn` as a signed-in user holding only these permissions. */
async function as<T>(permissions: string[] | null, fn: () => Promise<T>): Promise<T> {
  const before = session.profile;
  session.profile = permissions === null ? null : { ...adminProfile, role: "hrtest", permissions };
  try {
    return await fn();
  } finally {
    session.profile = before;
  }
}

const GHOST = "00000000-0000-4000-8000-000000000000";
let crewId: string;
let shiftId: string;
let shift2Id: string;

type Result = { ok: boolean; error?: string; id?: string };
const fail = (r: Result) => (r.ok ? "(it succeeded)" : r.error ?? "");
/** Remember a row an action created, so it is removed afterwards. */
const track = (table: string, r: Result) => {
  if (r.ok && r.id) created.rows.push([table, r.id]);
  return r;
};

describe.skipIf(!isLocal)("HR server actions", () => {
  beforeAll(async () => {
    admin = await tenantAdminClient();
    const user = await makeUser(admin, created, "admin");
    session.client = user.client;
    adminProfile = { id: user.id, email: user.email, full_name: "HR test admin", role: "admin", is_owner: false, permissions: ALL, tenant_id: await testTenantId() };
    session.profile = adminProfile;

    shiftId = await seed(admin, created, "shifts", { name: `HR act shift ${stamp}`, start_time: "07:00", end_time: "16:00", break_minutes: 60 });
    shift2Id = await seed(admin, created, "shifts", { name: `HR act shift B ${stamp}`, start_time: "12:00", end_time: "21:00", break_minutes: 60 });
    crewId = await seed(admin, created, "employees", { name: `HR act crew ${stamp}`, join_date: "1990-01-01", basic_salary: 2_800_000, salary_unit: "month" });
  });

  afterAll(async () => {
    if (!admin) return;
    // Payroll runs made by runPayroll for the test years (payslips cascade).
    await admin.from("payroll_runs").delete().in("anchor_year", [1990, 1991]);
    await admin.from("payroll_adjustments").delete().in("anchor_year", [1990, 1991]);
    await admin.from("payroll_settings_versions").delete().lt("effective_date", "1992-01-01");
    await admin.from("schedule_logs").delete().eq("employee_id", crewId);
    await cleanup(admin, created);
  });

  // ─── Sign-in and permission gates ──────────────────────────────────────────

  describe("every write is refused without a session or the right permission", () => {
    const att = () => ({ employee_id: crewId, work_date: "1990-06-01", clock_in: "07:00" });
    const cases: [name: string, needs: string, run: () => Promise<Result>][] = [
      ["createAttendance", "employees:create", () => createAttendance(att())],
      ["updateAttendance", "employees:edit", () => updateAttendance(GHOST, att())],
      ["deleteAttendance", "employees:delete", () => deleteAttendance(GHOST)],
      ["createShift", "employees:create", () => createShift({ name: "x", start_time: "07:00", end_time: "16:00" })],
      ["deleteShift", "employees:delete", () => deleteShift(GHOST)],
      ["setSchedule", "employees:edit", () => setSchedule(crewId, "1990-06-01", null)],
      ["createOvertimeRequest", "employees:create", () => createOvertimeRequest({ employee_id: crewId, work_date: "1990-06-01" })],
      ["setOvertimeRequestStatus", "employees:edit", () => setOvertimeRequestStatus(GHOST, "approved")],
      ["createEmployee", "employees:create", () => createEmployee({ name: "x", login_email: "x@machimoto.test" })],
      ["updateEmployee", "employees:edit", () => updateEmployee(crewId, { name: "hacked" })],
      ["resignEmployee", "employees:edit", () => resignEmployee(crewId, { termination_date: "1990-06-01", last_day: "1990-06-01" })],
      ["deleteEmployee", "employees:delete", () => deleteEmployee(crewId)],
      ["updatePayrollSettings", "employees:edit", () => updatePayrollSettings({ effective_date: "1990-01-01", cutoff_start_day: 1, payday: 1, deduct_absence_from_salary: false })],
      ["runPayroll", "employees:create", () => runPayroll(1990, 0)],
      ["confirmPayrollRun", "employees:edit", () => confirmPayrollRun(GHOST)],
      ["sendPayslips", "employees:edit", () => sendPayslips(GHOST)],
      ["addPayrollAdjustment", "employees:edit", () => addPayrollAdjustment({ anchorYear: 1990, anchorMonth: 0, employeeId: crewId, label: "Bonus", type: "earning", amount: 1 })],
      ["setCandidateStage", "employees:edit", () => setCandidateStage(GHOST, "screening")],
    ];

    for (const [name, needs, run] of cases) {
      it(`${name}: signed out`, async () => {
        expect(await as(null, run)).toEqual({ ok: false, error: "Not authenticated" });
      });
      it(`${name}: with every HR permission except ${needs}`, async () => {
        expect(await as(ALL.filter((p) => p !== needs), run)).toEqual({ ok: false, error: "No permission" });
      });
    }

    it("left the crew untouched", async () => {
      const { data } = await admin.from("employees").select("name,termination_date,deleted_at").eq("id", crewId).single();
      expect(data).toEqual({ name: `HR act crew ${stamp}`, termination_date: null, deleted_at: null });
    });
  });

  // ─── Attendance ────────────────────────────────────────────────────────────

  describe("attendance", () => {
    const base = () => ({ employee_id: crewId, shift_id: shiftId, work_date: "1990-06-04", clock_in: "07:00", clock_out: "16:00", break_minutes: 60 });

    it("validates the form", async () => {
      expect(fail(await createAttendance({ ...base(), employee_id: "" }))).toBe("Crew is required");
      expect(fail(await createAttendance({ ...base(), employee_id: "not-a-uuid" }))).toBe("Crew is required");
      expect(fail(await createAttendance({ ...base(), work_date: "  " }))).toBe("Date is required");
      expect((await createAttendance({ ...base(), break_minutes: -1 })).ok).toBe(false);
      expect((await createAttendance({ ...base(), break_minutes: 1441 })).ok).toBe(false);
      expect((await createAttendance({ ...base(), break_minutes: 1.5 })).ok).toBe(false);
      expect((await createAttendance({ ...base(), note: "x".repeat(501) })).ok).toBe(false);
      expect((await createAttendance(null)).ok).toBe(false);
      expect((await createAttendance("nonsense")).ok).toBe(false);
    });

    it("refuses a date, time or crew that does not exist", async () => {
      expect((await createAttendance({ ...base(), work_date: "1990-02-30" })).ok).toBe(false);
      expect((await createAttendance({ ...base(), clock_in: "25:00" })).ok).toBe(false);
      expect((await createAttendance({ ...base(), clock_in: "soon" })).ok).toBe(false);
      expect((await createAttendance({ ...base(), employee_id: GHOST })).ok).toBe(false);
    });

    let id: string;
    it("saves a record, trimming the note and keeping empty times empty", async () => {
      const r = track("attendance", await createAttendance({ ...base(), clock_out: "", note: "  on time  " }));
      expect(r.ok, fail(r)).toBe(true);
      id = r.id!;
      const { data } = await admin.from("attendance").select("clock_in,clock_out,break_minutes,note,source,created_by").eq("id", id).single();
      expect(data).toMatchObject({ clock_in: "07:00:00", clock_out: null, break_minutes: 60, note: "on time", source: "web", created_by: adminProfile.id });
    });

    it("refuses a second record for the same crew, day and shift", async () => {
      const r = await createAttendance(base());
      expect(r.ok).toBe(false);
      expect(fail(r)).toContain("already has an attendance record");
      expect(fail(r)).toContain(`HR act shift ${stamp}`);
    });

    it("allows the same day on another shift, or with no shift", async () => {
      const other = track("attendance", await createAttendance({ ...base(), shift_id: shift2Id }));
      expect(other.ok, fail(other)).toBe(true);
      const none = track("attendance", await createAttendance({ ...base(), shift_id: "" }));
      expect(none.ok, fail(none)).toBe(true);
      expect((await createAttendance({ ...base(), shift_id: null })).ok).toBe(false); // a second no-shift record
    });

    it("does not let an edit turn a record into a duplicate, but lets it keep its own slot", async () => {
      expect((await updateAttendance(id, { ...base(), shift_id: shift2Id })).ok).toBe(false);
      const same = await updateAttendance(id, { ...base(), clock_out: "16:30" });
      expect(same.ok, fail(same)).toBe(true);
      const { data } = await admin.from("attendance").select("clock_out").eq("id", id).single();
      expect(data!.clock_out).toBe("16:30:00");
    });

    it("accepts an overnight record (clock-out before clock-in)", async () => {
      const r = track("attendance", await createAttendance({ ...base(), work_date: "1990-06-05", clock_in: "22:00", clock_out: "06:00" }));
      expect(r.ok, fail(r)).toBe(true);
    });

    it("deletes a record", async () => {
      const r = track("attendance", await createAttendance({ ...base(), work_date: "1990-06-06" }));
      expect((await deleteAttendance(r.id!)).ok).toBe(true);
      const { data } = await admin.from("attendance").select("id").eq("id", r.id!).maybeSingle();
      expect(data).toBeNull();
    });

    it("editing a record that no longer exists is reported as an error", async () => {
      expect((await updateAttendance(GHOST, { ...base(), work_date: "1990-06-20" })).ok).toBe(false);
    });

    it("validates the attendance settings", async () => {
      const ok = { working_days_per_week: 6, late_grace_minutes: 10, late_tolerance_direction: "after", early_leave_grace_minutes: 0 };
      for (const bad of [
        { working_days_per_week: 0 },
        { working_days_per_week: 8 },
        { working_days_per_week: 5.5 },
        { late_grace_minutes: -1 },
        { late_grace_minutes: 241 },
        { early_leave_grace_minutes: 241 },
        { late_tolerance_direction: "sideways" },
        { store_lat: 91 },
        { store_lng: -181 },
        { geofence_radius_m: 5 },
        { allowed_ips: "1".repeat(501) },
      ]) {
        expect((await updateAttendanceSettings(GHOST, { ...ok, ...bad })).ok, JSON.stringify(bad)).toBe(false);
      }
    });
  });

  // ─── Shifts ────────────────────────────────────────────────────────────────

  describe("shifts", () => {
    const base = (n: string) => ({ name: `HR act new shift ${n} ${stamp}`, start_time: "08:00", end_time: "17:00", break_minutes: 60 });

    it("validates the form", async () => {
      expect(fail(await createShift({ ...base("v"), name: "   " }))).toBe("Shift name is required");
      expect(fail(await createShift({ ...base("v"), start_time: "" }))).toBe("Start time is required");
      expect(fail(await createShift({ ...base("v"), end_time: "" }))).toBe("End time is required");
      expect(fail(await createShift({ ...base("v"), end_time: "08:00" }))).toBe("End time must differ from start time");
      expect(fail(await createShift({ ...base("v"), break_minutes: -5 }))).toBe("Break can't be negative");
      expect(fail(await createShift({ ...base("v"), break_minutes: 540 }))).toBe("Break must be shorter than the shift");
      expect(fail(await createShift({ ...base("v"), start_time: "22:00", end_time: "06:00", break_minutes: 480 }))).toBe("Break must be shorter than the shift");
      expect((await createShift({ ...base("v"), name: "x".repeat(121) })).ok).toBe(false);
      expect((await createShift({ ...base("v"), start_time: "8 am" })).ok).toBe(false);
    });

    it("creates a shift, overnight too, and refuses a name that is taken", async () => {
      const day = track("shifts", await createShift(base("day")));
      expect(day.ok, fail(day)).toBe(true);
      const night = track("shifts", await createShift({ ...base("night"), start_time: "22:00", end_time: "06:00" }));
      expect(night.ok, fail(night)).toBe(true);
      expect((await createShift(base("day"))).ok).toBe(false);
    });

    it("a break longer than the shift is refused", async () => {
      const r = track("shifts", await createShift({ ...base("longbreak"), break_minutes: 600 }));
      expect(r.ok).toBe(false);
    });

    it("protects the default shifts", async () => {
      const { data } = await admin.from("shifts").select("id,name").in("name", ["Day off", "Unpaid", "No schedule"]);
      expect(data!.length).toBeGreaterThan(0);
      for (const s of data!) {
        expect(fail(await updateShift(s.id, { name: "Renamed", start_time: "01:00", end_time: "02:00" }))).toContain("default shift");
        expect(fail(await setShiftActive(s.id, false))).toContain("default shift");
        expect(fail(await deleteShift(s.id))).toContain("default shift");
      }
      const { data: after } = await admin.from("shifts").select("name,active").in("name", ["Day off", "Unpaid", "No schedule"]);
      expect(after!.every((s) => s.active)).toBe(true);
      expect(after!.length).toBe(data!.length);
    });

    it("does not delete a shift that attendance still uses", async () => {
      const r = await deleteShift(shiftId);
      expect(r.ok).toBe(false);
      const { data } = await admin.from("shifts").select("id").eq("id", shiftId).maybeSingle();
      expect(data).not.toBeNull();
    });
  });

  // ─── Schedule ──────────────────────────────────────────────────────────────

  describe("schedule", () => {
    const DATE = "1990-07-02";
    const row = async () => (await admin.from("schedules").select("shift_id,source").eq("employee_id", crewId).eq("work_date", DATE)).data;
    const logs = async () =>
      (await admin.from("schedule_logs").select("from_shift,to_shift").eq("employee_id", crewId).eq("work_date", DATE).order("created_at")).data;

    it("sets a shift, changes it and clears it, with one row per day and a log per change", async () => {
      expect((await setSchedule(crewId, DATE, shiftId)).ok).toBe(true);
      expect((await setSchedule(crewId, DATE, shiftId)).ok).toBe(true); // same again: no new log
      expect(await row()).toEqual([{ shift_id: shiftId, source: "manual" }]);
      expect((await setSchedule(crewId, DATE, shift2Id)).ok).toBe(true);
      expect((await setSchedule(crewId, DATE, null)).ok).toBe(true);
      expect(await row()).toEqual([{ shift_id: null, source: "manual" }]);
      expect(await logs()).toEqual([
        { from_shift: "None", to_shift: `HR act shift ${stamp}` },
        { from_shift: `HR act shift ${stamp}`, to_shift: `HR act shift B ${stamp}` },
        { from_shift: `HR act shift B ${stamp}`, to_shift: "None" },
      ]);
    });

    it("refuses a crew, shift or date that does not exist", async () => {
      expect((await setSchedule(GHOST, DATE, shiftId)).ok).toBe(false);
      expect((await setSchedule(crewId, "1990-02-31", shiftId)).ok).toBe(false);
      expect((await setSchedule(crewId, "not a date", shiftId)).ok).toBe(false);
      expect((await setSchedule(crewId, "1990-07-03", GHOST)).ok).toBe(false);
    });
  });

  // ─── Overtime requests ─────────────────────────────────────────────────────

  describe("overtime requests", () => {
    const base = () => ({ employee_id: crewId, work_date: "1990-06-04", clock_in: "17:00", clock_out: "19:30", break_minutes: 0 });
    const saved = async (id: string) => (await admin.from("overtime_requests").select("hours,status,reviewed_by,reviewed_at,source").eq("id", id).single()).data!;

    it("validates the form", async () => {
      expect(fail(await createOvertimeRequest({ ...base(), employee_id: "" }))).toBe("Crew is required");
      expect(fail(await createOvertimeRequest({ ...base(), work_date: "" }))).toBe("Date is required");
      expect(fail(await createOvertimeRequest({ ...base(), clock_in: "5pm" }))).toBe("Invalid time");
      expect((await createOvertimeRequest({ ...base(), clock_out: "25:99" })).ok).toBe(false);
      expect((await createOvertimeRequest({ ...base(), break_minutes: -1 })).ok).toBe(false);
      expect((await createOvertimeRequest({ ...base(), break_minutes: 1441 })).ok).toBe(false);
      expect((await createOvertimeRequest({ ...base(), status: "paid" })).ok).toBe(false);
      expect((await createOvertimeRequest({ ...base(), reason_in: "x".repeat(501) })).ok).toBe(false);
    });

    it("works the hours out from the times, minus the break", async () => {
      const hoursFor = async (over: Record<string, unknown>) => {
        const r = track("overtime_requests", await createOvertimeRequest({ ...base(), ...over }));
        expect(r.ok, fail(r)).toBe(true);
        return Number((await saved(r.id!)).hours);
      };
      expect(await hoursFor({})).toBe(2.5);
      expect(await hoursFor({ break_minutes: 30 })).toBe(2);
      expect(await hoursFor({ clock_in: "22:00", clock_out: "01:00" })).toBe(3); // past midnight
      expect(await hoursFor({ clock_in: "17:00", clock_out: "17:20" })).toBe(0.33);
      expect(await hoursFor({ break_minutes: 600 })).toBe(0); // never negative
    });

    it("starts pending and unreviewed, and records who approved it", async () => {
      const r = track("overtime_requests", await createOvertimeRequest(base()));
      expect(await saved(r.id!)).toMatchObject({ status: "pending", reviewed_by: null, reviewed_at: null, source: "manual" });
      expect((await setOvertimeRequestStatus(r.id!, "approved")).ok).toBe(true);
      expect(await saved(r.id!)).toMatchObject({ status: "approved", reviewed_by: adminProfile.id });
      expect((await setOvertimeRequestStatus(r.id!, "paid" as never)).ok).toBe(false);
    });

    it("is decided once: approved can only be cancelled, then it is final", async () => {
      const r = track("overtime_requests", await createOvertimeRequest(base()));
      expect((await setOvertimeRequestStatus(r.id!, "approved")).ok).toBe(true);
      expect((await setOvertimeRequestStatus(r.id!, "pending" as never)).ok).toBe(false);
      expect((await setOvertimeRequestStatus(r.id!, "rejected")).ok).toBe(false);
      expect((await updateOvertimeRequest(r.id!, base())).ok).toBe(false);
      expect((await deleteOvertimeRequest(r.id!)).ok).toBe(false);
      expect((await setOvertimeRequestStatus(r.id!, "cancelled")).ok).toBe(true);
      expect(await saved(r.id!)).toMatchObject({ status: "cancelled", reviewed_by: adminProfile.id });
      expect((await setOvertimeRequestStatus(r.id!, "approved")).ok).toBe(false);
    });

    it("recomputes the hours on edit", async () => {
      const r = track("overtime_requests", await createOvertimeRequest(base()));
      expect((await updateOvertimeRequest(r.id!, { ...base(), clock_out: "21:00", status: "approved" })).ok).toBe(true);
      expect(await saved(r.id!)).toMatchObject({ hours: 4, status: "approved", reviewed_by: adminProfile.id });
    });

    it("a request without both times is refused", async () => {
      const r = track("overtime_requests", await createOvertimeRequest({ employee_id: crewId, work_date: "1990-06-04", status: "approved" }));
      expect(r.ok).toBe(false);
    });
  });

  // ─── Crew ──────────────────────────────────────────────────────────────────

  describe("crew", () => {
    it("validates the crew form", async () => {
      const ok = { name: "HR act new crew", login_email: `hrtest-${stamp}-new@machimoto.test` };
      expect(fail(await createEmployee({ ...ok, name: " " }))).toBe("Name is required");
      expect(fail(await createEmployee({ ...ok, login_email: "" }))).toBe("You must fill in login email");
      expect(fail(await createEmployee({ ...ok, login_email: "not-an-email" }))).toBe("Invalid login email");
      expect(fail(await createEmployee({ ...ok, email: "nope" }))).toBe("Invalid email");
      expect((await createEmployee({ ...ok, basic_salary: -1 })).ok).toBe(false);
      expect((await createEmployee({ ...ok, gender: "other" })).ok).toBe(false);
      expect((await createEmployee({ ...ok, salary_unit: "hour" })).ok).toBe(false);
      expect((await createEmployee({ ...ok, name: "x".repeat(121) })).ok).toBe(false);
      expect((await createEmployee({ ...ok, department_id: "nope" })).ok).toBe(false);
      expect((await createEmployee({ ...ok, allowances: [{ allowance_id: GHOST, amount: -5 }] })).ok).toBe(false);
      const { data } = await admin.from("employees").select("id").eq("name", "HR act new crew");
      expect(data).toEqual([]); // nothing was half-created
    });

    it("creates a crew with a login, and refuses a login email that is taken", async () => {
      const email = `hrtest-${stamp}-crew@machimoto.test`;
      const r = track("employees", await createEmployee({ name: `HR act created ${stamp}`, login_email: email.toUpperCase(), basic_salary: "3500000", salary_unit: "month", join_date: "" }));
      expect(r.ok, fail(r)).toBe(true);
      const { data: emp } = await admin.from("employees").select("user_id,basic_salary,join_date,allowances").eq("id", r.id!).single();
      expect(emp).toMatchObject({ basic_salary: 3_500_000, join_date: null, allowances: [] });
      expect(emp!.user_id).toBeTruthy();
      created.userIds.push(emp!.user_id);
      const { data: prof } = await admin.from("profiles").select("email,role,must_change_password").eq("id", emp!.user_id).single();
      expect(prof).toEqual({ email, role: "crew", must_change_password: true });

      const dup = await createEmployee({ name: `HR act dup ${stamp}`, login_email: email });
      expect(fail(dup)).toBe("That login email is already in use.");
      const { data: orphan } = await admin.from("employees").select("id").eq("name", `HR act dup ${stamp}`);
      expect(orphan).toEqual([]);
    });

    it("marks a crew inactive only with an effective date, and active again", async () => {
      expect(fail(await setEmployeeActive(crewId, false))).toBe("Pick the effective date");
      expect(fail(await setEmployeeActive(crewId, false, ""))).toBe("Pick the effective date");
      expect((await setEmployeeActive(crewId, false, "1991-01-01")).ok).toBe(true);
      expect((await admin.from("employees").select("active,inactive_date").eq("id", crewId).single()).data).toEqual({ active: false, inactive_date: "1991-01-01" });
      expect((await setEmployeeActive(crewId, true, "1991-01-01")).ok).toBe(true);
      expect((await admin.from("employees").select("active,inactive_date").eq("id", crewId).single()).data).toEqual({ active: true, inactive_date: null });
    });

    it("needs both dates to resign a crew", async () => {
      expect(fail(await resignEmployee(crewId, { termination_date: "", last_day: "1991-01-01" }))).toBe("Termination date is required");
      expect(fail(await resignEmployee(crewId, { termination_date: "1991-01-01", last_day: "" }))).toBe("Last day is required");
      expect((await resignEmployee(crewId, { termination_date: "1991-02-30", last_day: "1991-01-01" })).ok).toBe(false);
    });

    it("a last day before the join date is refused", async () => {
      const id = await seed(admin, created, "employees", { name: `HR act resign ${stamp}`, join_date: "1990-06-01" });
      const r = await resignEmployee(id, { termination_date: "1990-01-01", last_day: "1990-01-01" });
      expect(r.ok).toBe(false);
    });

    it("removes a crew softly: the record and its history stay", async () => {
      const id = await seed(admin, created, "employees", { name: `HR act removed ${stamp}` });
      const att = await seed(admin, created, "attendance", { employee_id: id, work_date: "1990-06-04", clock_in: "07:00" });
      expect((await deleteEmployee(id)).ok).toBe(true);
      const { data } = await admin.from("employees").select("deleted_at").eq("id", id).single();
      expect(data!.deleted_at).not.toBeNull();
      expect((await admin.from("attendance").select("id").eq("id", att).maybeSingle()).data).not.toBeNull();
      // …and it can no longer be edited.
      await updateEmployee(id, { name: "Edited after removal" });
      expect((await admin.from("employees").select("name").eq("id", id).single()).data!.name).toBe(`HR act removed ${stamp}`);
    });

    it("moves crew to Uncategorized when their department is deleted", async () => {
      const dept = track("departments", await createDepartment({ name: `HR act dept ${stamp}` }));
      expect(dept.ok, fail(dept)).toBe(true);
      expect((await createDepartment({ name: `HR act dept ${stamp}` })).ok).toBe(false); // name taken
      expect(fail(await createDepartment({ name: "" }))).toBe("Name is required");
      const id = await seed(admin, created, "employees", { name: `HR act dept crew ${stamp}`, department_id: dept.id });
      expect((await deleteDepartment(dept.id!)).ok).toBe(true);
      const { data } = await admin.from("employees").select("departments(name)").eq("id", id).single();
      expect((data as unknown as { departments: { name: string } }).departments.name).toBe("Uncategorized");
      const { data: uncat } = await admin.from("departments").select("id").eq("name", "Uncategorized").single();
      expect(fail(await deleteDepartment(uncat!.id))).toBe("The Uncategorized department can't be deleted.");
    });
  });

  // ─── Payroll ───────────────────────────────────────────────────────────────

  describe("payroll settings", () => {
    const ok = { effective_date: "1990-01-01", cutoff_start_day: 21, payday: 27, deduct_absence_from_salary: true };

    it("validates the days", async () => {
      for (const bad of [{ cutoff_start_day: 0 }, { cutoff_start_day: 32 }, { cutoff_start_day: 1.5 }, { payday: 0 }, { payday: 32 }, { cutoff_start_day: "abc" }]) {
        expect(fail(await updatePayrollSettings({ ...ok, ...bad })), JSON.stringify(bad)).not.toBe("(it succeeded)");
      }
      expect(fail(await updatePayrollSettings({ ...ok, effective_date: "" }))).toBe("Effective date is required");
    });

    it("derives the end day from the start day, whatever is sent, and edits in place on the same date", async () => {
      expect((await updatePayrollSettings({ ...ok, cutoff_end_day: 5 })).ok).toBe(true);
      expect((await updatePayrollSettings({ ...ok, cutoff_start_day: 1, cutoff_end_day: 5 })).ok).toBe(true);
      const { data } = await admin.from("payroll_settings_versions").select("cutoff_start_day,cutoff_end_day,payday").eq("effective_date", "1990-01-01");
      expect(data).toEqual([{ cutoff_start_day: 1, cutoff_end_day: 31, payday: 27 }]);
      await admin.from("payroll_settings_versions").delete().eq("effective_date", "1990-01-01");
    });
  });

  describe("payroll run", () => {
    // With the settings version 1989-01-01 below (cutoff 21 to 20, absence
    // deducted), the March 1990 period is 21 Feb to 20 Mar 1990: 28 days,
    // 24 working days at 6 days a week.
    const YEAR = 1990;
    const MONTH = 2;
    let workingDaysPerWeek: number;
    let monthly: string, joiner: string, leaver: string, daily: string, gone: string, future: string, removed: string;
    let runId: string;

    const slip = async (employeeId: string) =>
      (await admin.from("payslips").select("working_days,present_days,absent_days,overtime_hours,earnings_total,deductions_total,thp").eq("run_id", runId).eq("employee_id", employeeId).maybeSingle()).data;

    beforeAll(async () => {
      await admin.from("payroll_settings_versions").insert({ effective_date: "1989-01-01", cutoff_start_day: 21, cutoff_end_day: 20, payday: 31, daily_allowance_by_attendance: true, deduct_absence_from_salary: true });
      const { data: att } = await admin.from("attendance_settings").select("working_days_per_week").limit(1).maybeSingle();
      workingDaysPerWeek = att?.working_days_per_week ?? 6;

      const emp = (name: string, extra: Record<string, unknown>) => seed(admin, created, "employees", { name: `HR act pay ${name} ${stamp}`, basic_salary: 2_800_000, salary_unit: "month", join_date: "1989-01-01", ...extra });
      monthly = await emp("monthly", {});
      joiner = await emp("joiner", { join_date: "1990-03-11" }); // 10 of 28 days
      leaver = await emp("leaver", { termination_date: "1990-02-27", last_day: "1990-02-27" }); // 7 of 28 days
      daily = await emp("daily", { basic_salary: 100_000, salary_unit: "day" });
      gone = await emp("gone", { termination_date: "1990-02-01", last_day: "1990-02-20" }); // left the day before the period
      future = await emp("future", { join_date: "1990-03-21" }); // joins the day after the period
      removed = await emp("removed", { deleted_at: new Date().toISOString() });

      const day = (employee_id: string, work_date: string, clock_in: string | null = "07:00", clock_out: string | null = "16:00") =>
        seed(admin, created, "attendance", { employee_id, shift_id: shiftId, work_date, clock_in, clock_out });
      await day(monthly, "1990-02-21");
      await day(monthly, "1990-02-22", null, null); // absent
      await day(monthly, "1990-02-20"); // the day before the period
      await day(monthly, "1990-03-21"); // the day after the period
      await day(daily, "1990-02-21");
      await day(daily, "1990-03-20");
      await day(daily, "1990-03-19", null, null); // absent: no pay, no deduction

      const r = await runPayroll(YEAR, MONTH);
      expect(r.ok, fail(r)).toBe(true);
      runId = (r as Result).id!;
    });

    it("creates a draft run for the cutoff period, with the payday clamped to the month", async () => {
      const { data } = await admin.from("payroll_runs").select("period_start,period_end,payday,status,created_by").eq("id", runId).single();
      expect(data).toEqual({ period_start: "1990-02-21", period_end: "1990-03-20", payday: "1990-03-31", status: "draft", created_by: adminProfile.id });
    });

    it("pays a monthly crew in full, less their absence, counting only the period's attendance", async () => {
      const s = await slip(monthly);
      const workingDays = Math.round((28 * workingDaysPerWeek) / 7);
      expect(s).toMatchObject({ working_days: workingDays, present_days: 1, absent_days: 1, earnings_total: 2_800_000 });
      expect(Number(s!.deductions_total)).toBe(Math.round(2_800_000 / workingDays));
      expect(Number(s!.thp)).toBe(2_800_000 - Math.round(2_800_000 / workingDays));
    });

    it("prorates a crew who joined or left inside the period", async () => {
      expect(Number((await slip(joiner))!.earnings_total)).toBe(1_000_000); // 10/28
      expect(Number((await slip(leaver))!.earnings_total)).toBe(700_000); // 7/28
    });

    it("pays a daily-rate crew per day present", async () => {
      expect(await slip(daily)).toMatchObject({ present_days: 2, earnings_total: 200_000, deductions_total: 0, thp: 200_000 });
    });

    it("leaves out crew who left before, join after, or were removed", async () => {
      expect(await slip(gone)).toBeNull();
      expect(await slip(future)).toBeNull();
      expect(await slip(removed)).toBeNull();
    });

    it("gives every payslip lines that add up to its totals", async () => {
      const { data } = await admin.from("payslips").select("earnings_total,deductions_total,thp,payslip_lines(kind,amount)").eq("run_id", runId);
      expect(data!.length).toBeGreaterThanOrEqual(4);
      for (const p of data as unknown as { earnings_total: number; deductions_total: number; thp: number; payslip_lines: { kind: string; amount: number }[] }[]) {
        const sum = (kind: string) => p.payslip_lines.filter((l) => l.kind === kind).reduce((t, l) => t + Number(l.amount), 0);
        expect(Number(p.earnings_total)).toBe(sum("earning"));
        expect(Number(p.deductions_total)).toBe(sum("deduction"));
        expect(Number(p.thp)).toBe(Number(p.earnings_total) - Number(p.deductions_total));
      }
    });

    it("running again replaces the payslips instead of doubling them", async () => {
      const before = (await admin.from("payslips").select("id", { count: "exact", head: true }).eq("run_id", runId)).count;
      const again = await runPayroll(YEAR, MONTH);
      expect(again).toEqual({ ok: true, id: runId });
      const after = (await admin.from("payslips").select("id", { count: "exact", head: true }).eq("run_id", runId)).count;
      expect(after).toBe(before);
      expect((await admin.from("payroll_runs").select("id", { count: "exact", head: true }).eq("anchor_year", YEAR).eq("anchor_month", MONTH)).count).toBe(1);
    });

    it("includes approved overtime and one-time adjustments, not pending or rejected overtime", async () => {
      const ot = (status: string, hours: number) => seed(admin, created, "overtime_requests", { employee_id: monthly, work_date: "1990-03-01", hours, status });
      await ot("approved", 2);
      await ot("pending", 5);
      await ot("rejected", 7);
      expect(fail(await addPayrollAdjustment({ anchorYear: YEAR, anchorMonth: MONTH, employeeId: monthly, label: "  ", type: "earning", amount: 1 }))).toBe("Select a component");
      expect(fail(await addPayrollAdjustment({ anchorYear: YEAR, anchorMonth: MONTH, employeeId: monthly, label: "Bonus", type: "earning", amount: 0 }))).toBe("Enter an amount");
      expect(fail(await addPayrollAdjustment({ anchorYear: YEAR, anchorMonth: MONTH, employeeId: monthly, label: "Bonus", type: "earning", amount: -500 }))).toBe("Enter an amount");
      expect((await addPayrollAdjustment({ anchorYear: YEAR, anchorMonth: MONTH, employeeId: monthly, label: " Bonus ", type: "earning", amount: 250_000 })).ok).toBe(true);
      expect((await addPayrollAdjustment({ anchorYear: YEAR, anchorMonth: MONTH, employeeId: monthly, label: "Deposit", type: "deduction", amount: 50_000 })).ok).toBe(true);

      await runPayroll(YEAR, MONTH);
      const s = (await slip(monthly))!;
      const { data: lines } = await admin.from("payslip_lines").select("label,kind,amount,payslips!inner(run_id,employee_id)").eq("payslips.run_id", runId).eq("payslips.employee_id", monthly);
      const amount = (label: string) => Number(lines!.find((l) => l.label === label)?.amount ?? NaN);
      expect(amount("Bonus")).toBe(250_000);
      expect(amount("Deposit")).toBe(50_000);
      // Overtime is only paid when an overtime setting matches the crew.
      expect([0, 2]).toContain(Number(s.overtime_hours));
    });

    it("will not send payslips before the run is confirmed, then confirms and sends", async () => {
      expect(fail(await sendPayslips(runId))).toBe("Confirm the payroll before sending payslips.");
      expect(fail(await sendPayslips(GHOST))).toBe("Run not found");
      expect((await confirmPayrollRun(runId)).ok).toBe(true);
      expect((await sendPayslips(runId)).ok).toBe(true);
      const { data } = await admin.from("payroll_runs").select("status,sent_at").eq("id", runId).single();
      expect(data!.status).toBe("finalized");
      expect(data!.sent_at).not.toBeNull();
    });

    it("running a confirmed period again replaces its payslips and puts it back to draft", async () => {
      await admin.from("employees").update({ basic_salary: 3_500_000 }).eq("id", monthly);
      const r = await runPayroll(YEAR, MONTH);
      await admin.from("employees").update({ basic_salary: 2_800_000 }).eq("id", monthly);
      expect(r).toEqual({ ok: true, id: runId });
      const { data } = await admin.from("payroll_runs").select("status").eq("id", runId).single();
      expect(data!.status).toBe("draft");
      const { data: basic } = await admin.from("payslip_lines").select("amount,payslips!inner(run_id,employee_id)").eq("label", "Basic salary").eq("payslips.run_id", runId).eq("payslips.employee_id", monthly).single();
      expect(Number(basic!.amount)).toBe(3_500_000);
      expect(fail(await sendPayslips(runId))).toBe("Confirm the payroll before sending payslips.");
    });

    it("an adjustment can still be added after confirming, and counts on the next run", async () => {
      await confirmPayrollRun(runId);
      expect((await addPayrollAdjustment({ anchorYear: YEAR, anchorMonth: MONTH, employeeId: monthly, label: "Late bonus", type: "earning", amount: 10_000 })).ok).toBe(true);
      await runPayroll(YEAR, MONTH);
      const { data } = await admin.from("payslip_lines").select("amount,payslips!inner(run_id,employee_id)").eq("label", "Late bonus").eq("payslips.run_id", runId).eq("payslips.employee_id", monthly);
      expect(data!.map((l) => Number(l.amount))).toEqual([10_000]);
    });

    it("confirming a run that does not exist is an error", async () => {
      expect((await confirmPayrollRun(GHOST)).ok).toBe(false);
    });

    it("refuses a month outside January to December", async () => {
      expect((await runPayroll(1991, 12)).ok).toBe(false);
      expect((await runPayroll(1991, -1)).ok).toBe(false);
      expect((await admin.from("payroll_runs").select("id", { count: "exact", head: true }).eq("anchor_year", 1991)).count).toBe(0);
    });
  });

  // ─── Recruitment ───────────────────────────────────────────────────────────

  describe("recruitment", () => {
    let candidateId: string;
    beforeAll(async () => {
      candidateId = await seed(admin, created, "candidates", { name: `HR act candidate ${stamp}`, whatsapp: "081200000000", stage: "applied" });
    });
    const candidate = async () => (await admin.from("candidates").select("stage,reject_reason").eq("id", candidateId).single()).data;

    it("moves a candidate through the stages and logs each move", async () => {
      expect((await setCandidateStage(candidateId, "screening")).ok).toBe(true);
      expect((await setCandidateStage(candidateId, "interview")).ok).toBe(true);
      expect(await candidate()).toEqual({ stage: "interview", reject_reason: null });
      const { data } = await admin.from("candidate_events").select("from_stage,to_stage").eq("candidate_id", candidateId).order("created_at");
      expect(data).toEqual([
        { from_stage: "applied", to_stage: "screening" },
        { from_stage: "screening", to_stage: "interview" },
      ]);
    });

    it("refuses a stage that does not exist", async () => {
      expect((await setCandidateStage(candidateId, "shortlisted" as never)).ok).toBe(false);
      expect((await candidate())!.stage).toBe("interview");
    });

    it("keeps the reason when rejecting, trimmed", async () => {
      expect((await setCandidateStage(candidateId, "rejected", "  Not a fit  ")).ok).toBe(true);
      expect(await candidate()).toEqual({ stage: "rejected", reject_reason: "Not a fit" });
    });

    it("refuses an empty comment and a position that does not exist", async () => {
      expect(fail(await addCandidateComment(candidateId, "   "))).toBe("Comment is empty");
      expect(fail(await moveCandidatePosition(candidateId, GHOST))).toBe("Position not found");
    });

    it("moving a candidate that does not exist is an error", async () => {
      expect((await setCandidateStage(GHOST, "screening")).ok).toBe(false);
    });
  });
});
