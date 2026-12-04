import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";
import { modulePerms } from "@/lib/permissions";
import { Page } from "@/pixel";
import { getTimeOffAdjustments, getTimeOffPolicy, getTimeOffRequests } from "@/app/actions/time-off";
import { crewHasLeft, type CrewTenure } from "@/lib/crew-access";
import { todayJakarta } from "@/lib/time-off";
import { TimeOffPolicyBalances, type TimeOffCrew } from "@/components/employees/time-off-manager";

export const dynamic = "force-dynamic";

/** One policy's balances: the crew assigned to it, with what each has taken and has left. */
export default async function TimeOffPolicyBalancesPage({ params }: { params: Promise<{ policyId: string }> }) {
  const { policyId } = await params;
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "time_off")) notFound();
  const perms = modulePerms(profile, "employees");
  if (!perms.view) redirect("/hr/time-off");

  const supabase = await createClient();
  const [policy, requests, adjustments, { data: crewData }] = await Promise.all([
    getTimeOffPolicy(policyId),
    getTimeOffRequests(policyId),
    getTimeOffAdjustments({ policyId }),
    supabase
      .from("employees")
      .select("id,name,join_date,photo_url,active,inactive_date,termination_date,last_day")
      .is("deleted_at", null)
      .order("name"),
  ]);
  if (!policy) notFound();
  const today = todayJakarta();
  // Crew who have left (resigned or inactive) no longer have a balance to follow.
  const crew = ((crewData ?? []) as (TimeOffCrew & CrewTenure)[]).filter((c) => !crewHasLeft(c, today));

  return (
    <Page title={`${policy.name} balances`} breadcrumb={[{ label: "Time off", href: "/hr/time-off?tab=balances" }]}>
      <TimeOffPolicyBalances
        policy={policy}
        crew={crew}
        requests={requests}
        adjustments={adjustments}
        today={today}
        canEdit={perms.edit}
      />
    </Page>
  );
}
