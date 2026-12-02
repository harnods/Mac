import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, Page } from "@/pixel";
import { getPayrollSettings } from "@/app/actions/payroll";
import { getScheduleLogs } from "@/app/actions/schedule";
import { ScheduleGrid } from "@/components/employees/schedule-grid";
import { ScheduleChangelog } from "@/components/employees/schedule-changelog";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  // Schedule patterns are where shift schedules are added, edited and deleted.
  const manageButton =
    perms.create || perms.edit || perms.delete ? (
      <Button variant="secondary" href="/hr/schedule-patterns">
        Manage schedules
      </Button>
    ) : undefined;
  // Add without View: no grid, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Schedule" actions={manageButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  const payroll = await getPayrollSettings();
  const cutoffStartDay = payroll?.cutoff_start_day ?? 21;
  const cutoffEndDay = payroll?.cutoff_end_day ?? 20;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  // Active roster (exclude resigned). Only crew are rostered; users who aren't crew have no row.
  // Load the full roster with the dates that bound each crew's employment; the
  // grid shows only crew whose window overlaps the viewed period.
  const crewQuery = supabase
    .from("employees")
    .select("id,name,join_date,inactive_date,termination_date,last_day,job_positions(name)")
    .is("deleted_at", null)
    .order("name");

  const [{ data: crewData }, { data: shiftRows }, scheduleLogs] = await Promise.all([
    crewQuery,
    supabase.from("shifts").select("id,name,start_time,end_time,active").order("start_time", { nullsFirst: true }),
    getScheduleLogs(),
  ]);

  const crew = ((crewData ?? []) as unknown as {
    id: string; name: string; join_date: string | null; inactive_date: string | null;
    termination_date: string | null; last_day: string | null; job_positions: { name: string } | null;
  }[]).map(({ job_positions, ...c }) => ({ ...c, jobPosition: job_positions?.name ?? null }));
  const shifts = (shiftRows ?? []) as { id: string; name: string; start_time: string | null; end_time: string | null; active: boolean }[];

  return (
    <Page title="Schedule" actions={manageButton}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
        <ScheduleGrid
          crew={crew}
          shifts={shifts}
          cutoffStartDay={cutoffStartDay}
          cutoffEndDay={cutoffEndDay}
          today={today}
          canEdit={perms.edit}
        />
        <ScheduleChangelog logs={scheduleLogs} />
      </div>
    </Page>
  );
}
