import { notFound } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Page } from "@/pixel";
import { getTimeOffPolicies } from "@/app/actions/time-off";
import { NewTimeOffPolicyButton, TimeOffPoliciesManager } from "@/components/employees/time-off-policies-manager";

export const dynamic = "force-dynamic";

export default async function TimeOffPoliciesPage() {
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "time_off")) notFound();
  const perms = modulePerms(profile, "employees");
  const newButton = perms.create ? <NewTimeOffPolicyButton /> : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Time off policies" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const policies = await getTimeOffPolicies();

  return (
    <Page title="Time off policies" actions={newButton}>
      <TimeOffPoliciesManager policies={policies} canCreate={perms.create} canEdit={perms.edit} canDelete={perms.delete} />
    </Page>
  );
}
