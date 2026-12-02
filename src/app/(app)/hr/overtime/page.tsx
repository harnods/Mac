import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Page } from "@/pixel";
import { getOvertimeRequests } from "@/app/actions/overtime-request";
import { NewOvertimeButton, OvertimeRequestManager } from "@/components/employees/overtime-request-manager";

export const dynamic = "force-dynamic";

export default async function OvertimePage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const supabase = await createClient();
  const crewQuery = supabase.from("employees").select("id,name").is("deleted_at", null).order("name");

  // Add without View: no list, just the way to add.
  if (!perms.view) {
    const { data: crewData } = perms.create ? await crewQuery : { data: [] };
    const crew = (crewData ?? []) as { id: string; name: string }[];
    return (
      <Page title="Overtime" actions={perms.create ? <NewOvertimeButton crew={crew} /> : undefined}>
        <NoViewState />
      </Page>
    );
  }

  const [requests, { data: crewData }] = await Promise.all([
    getOvertimeRequests(),
    crewQuery,
  ]);
  const crew = (crewData ?? []) as { id: string; name: string }[];

  return (
    <Page title="Overtime" actions={perms.create ? <NewOvertimeButton crew={crew} /> : undefined}>
      <OvertimeRequestManager
        requests={requests}
        crew={crew}
        canCreate={perms.create}
        canEdit={perms.edit}
        canDelete={perms.delete}
      />
    </Page>
  );
}
