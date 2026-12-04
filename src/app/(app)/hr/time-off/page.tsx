import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Page } from "@/pixel";
import { getTimeOffAdjustments, getTimeOffPolicies, getTimeOffRequests } from "@/app/actions/time-off";
import { crewHasLeft, type CrewTenure } from "@/lib/crew-access";
import { todayJakarta } from "@/lib/time-off";
import {
  NewTimeOffButton,
  TimeOffBalances,
  TimeOffRequestManager,
  TimeOffTabs,
  type TimeOffCrew,
} from "@/components/employees/time-off-manager";

export const dynamic = "force-dynamic";

type CrewRow = CrewTenure & { id: string; name: string; join_date: string | null; photo_url: string | null };

/** The crew for the page, each marked with whether they have left (resigned or inactive) as of today. */
function toTimeOffCrew(rows: unknown, today: string): TimeOffCrew[] {
  return ((rows ?? []) as CrewRow[]).map((c) => ({
    id: c.id,
    name: c.name,
    join_date: c.join_date,
    photo_url: c.photo_url,
    left: crewHasLeft(c, today),
  }));
}

export default async function TimeOffPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const view = tab === "balances" ? "balances" : "requests";
  const today = todayJakarta();
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "time_off")) notFound();
  const perms = modulePerms(profile, "employees");
  const supabase = await createClient();
  const crewQuery = supabase.from("employees").select("id,name,join_date,photo_url,active,inactive_date,termination_date,last_day").is("deleted_at", null).order("name");

  // Add without View: no list, just the way to add.
  if (!perms.view) {
    const [{ data: crewData }, policies] = perms.create ? await Promise.all([crewQuery, getTimeOffPolicies()]) : [{ data: [] }, []];
    const crew = toTimeOffCrew(crewData, today);
    return (
      <Page title="Time off" actions={perms.create ? <NewTimeOffButton crew={crew} policies={policies} requests={[]} today={today} /> : undefined}>
        <NoViewState />
      </Page>
    );
  }

  const [requests, policies, adjustments, { data: crewData }] = await Promise.all([
    getTimeOffRequests(),
    getTimeOffPolicies(),
    getTimeOffAdjustments(),
    crewQuery,
  ]);
  const crew = toTimeOffCrew(crewData, today);

  return (
    <Page
      title="Time off"
      actions={perms.create ? <NewTimeOffButton crew={crew} policies={policies} requests={requests} adjustments={adjustments} today={today} /> : undefined}
    >
      <TimeOffTabs current={view} />
      {view === "balances" ? (
        <TimeOffBalances crew={crew} policies={policies} requests={requests} today={today} />
      ) : (
        <TimeOffRequestManager
          requests={requests}
          crew={crew}
          policies={policies}
          adjustments={adjustments}
          today={today}
          canCreate={perms.create}
          canEdit={perms.edit}
          canDelete={perms.delete}
        />
      )}
    </Page>
  );
}
