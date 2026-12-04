import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Banner, Button, EmptyState, Page } from "@/pixel";
import { AttendanceDateBar } from "@/components/employees/attendance-date-bar";
import { AttendanceFilter } from "@/components/employees/attendance-filter";
import { AttendanceTable } from "@/components/employees/attendance-table";
import { AttendanceFormDialog } from "@/components/employees/attendance-form-dialog";
import { getAttendanceFormData, getAttendanceSettings } from "@/app/actions/attendance";
import type { AttendanceWithRelations } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

function todayJakarta() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; date?: string; debug?: string }>;
}) {
  const { q = "", date: rawDate, debug } = await searchParams;
  const today = todayJakarta();
  const date = rawDate && DATE_RE.test(rawDate) ? rawDate : today;

  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");

  // Add without View: no list, just the way to add.
  if (!perms.view) {
    const addFormData = perms.create ? await getAttendanceFormData() : null;
    return (
      <Page
        title="Attendance"
        actions={addFormData ? <AttendanceFormDialog formData={addFormData} triggerLabel="New attendance" /> : undefined}
      >
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  const [{ data: items }, { data: otItems }, formData, settings] = await Promise.all([
    (() => {
      let query = supabase
        .from("attendance")
        .select(
          "*, employees!inner(id,name,photo_url,job_positions(name)), shifts(id,name,start_time,end_time), creator:profiles!created_by(full_name,email), updater:profiles!updated_by(full_name,email)",
        )
        .eq("work_date", date)
        .order("clock_in", { ascending: true, nullsFirst: false });
      if (q.trim()) query = query.ilike("employees.name", `%${q.trim()}%`);
      return query;
    })(),
    supabase
      .from("overtime_requests")
      .select("employee_id,clock_in,clock_out,break_minutes,hours,status")
      .eq("work_date", date)
      .not("clock_in", "is", null),
    getAttendanceFormData(),
    getAttendanceSettings(),
  ]);

  // Overtime for the day, aggregated per crew (earliest in, latest out, summed).
  const overtimeByEmp: Record<string, { clock_in: string | null; clock_out: string | null; break_minutes: number; hours: number }> = {};
  for (const o of (otItems ?? []) as { employee_id: string; clock_in: string | null; clock_out: string | null; break_minutes: number; hours: number }[]) {
    const cur = overtimeByEmp[o.employee_id];
    if (!cur) {
      overtimeByEmp[o.employee_id] = { clock_in: o.clock_in, clock_out: o.clock_out, break_minutes: o.break_minutes ?? 0, hours: Number(o.hours) || 0 };
    } else {
      if (o.clock_in && (!cur.clock_in || o.clock_in < cur.clock_in)) cur.clock_in = o.clock_in;
      if (o.clock_out && (!cur.clock_out || o.clock_out > cur.clock_out)) cur.clock_out = o.clock_out;
      cur.break_minutes += o.break_minutes ?? 0;
      cur.hours += Number(o.hours) || 0;
    }
  }

  const grace = {
    lateGraceMinutes: settings?.late_grace_minutes ?? 0,
    lateToleranceDirection: settings?.late_tolerance_direction ?? "after",
    earlyLeaveGraceMinutes: settings?.early_leave_grace_minutes ?? 0,
  };

  // Hide "No schedule" rows (part-timers not rostered that day) from the index.
  const list = ((items ?? []) as unknown as AttendanceWithRelations[]).filter(
    (r) => r.shifts?.name !== "No schedule",
  );
  const emptyFormData = { crew: [], shifts: [] };

  return (
    <Page
      title="Attendance"
      actions={
        perms.create && formData ? <AttendanceFormDialog formData={formData} triggerLabel="New attendance" /> : undefined
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {debug === "1" && (
          <Banner variant="warning">
            role={String(profile?.role)} · viewAs={String(profile?.viewingAsRole)} · canCreate={String(perms.create)} · canEdit={String(perms.edit)} · formData=
            {String(!!formData)} · perms={profile?.permissions?.length ?? "null"}
          </Banner>
        )}

        <Suspense fallback={null}>
          <AttendanceDateBar selectedDate={date} today={today} />
        </Suspense>

        <Suspense fallback={null}>
          <AttendanceFilter />
        </Suspense>

        {list.length === 0 ? (
          q.trim() ? (
            <EmptyState
              inline
              title="No results found"
              description="No crew match your search on this day."
              action={
                <Button variant="secondary" href={`/hr/attendance?date=${date}`}>
                  Clear all filters
                </Button>
              }
            />
          ) : (
            <EmptyState title="No attendance" description="Attendance recorded on this day will appear here." />
          )
        ) : (
          <AttendanceTable
            list={list}
            overtimeByEmp={overtimeByEmp}
            canEdit={perms.edit}
            canDelete={perms.delete}
            formData={formData ?? emptyFormData}
            grace={grace}
          />
        )}
      </div>
    </Page>
  );
}
