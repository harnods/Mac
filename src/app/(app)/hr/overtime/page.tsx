import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { getOvertimeRequests } from "@/app/actions/overtime-request";
import { NewOvertimeButton, OvertimeRequestManager } from "@/components/employees/overtime-request-manager";

export const dynamic = "force-dynamic";

export default async function OvertimePage() {
  const profile = await getCurrentProfile();
  const isAdmin = can(profile, P.EMPLOYEES_WRITE);
  const supabase = await createClient();

  const [requests, { data: crewData }] = await Promise.all([
    getOvertimeRequests(),
    supabase.from("employees").select("id,name").is("deleted_at", null).order("name"),
  ]);
  const crew = (crewData ?? []) as { id: string; name: string }[];

  return (
    <Page title="Overtime" actions={isAdmin ? <NewOvertimeButton crew={crew} /> : undefined}>
      <OvertimeRequestManager requests={requests} crew={crew} isAdmin={isAdmin} />
    </Page>
  );
}
