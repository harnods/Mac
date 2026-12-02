import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { getRolesWithPermissions } from "@/app/actions/permissions";
import { EmptyState, Page } from "@/pixel";
import { NewRoleButton, RolesTable } from "@/components/settings/role-permissions-editor";

export const dynamic = "force-dynamic";

/** Roles & permissions: every role, with its back-office access and how many users hold it. */
export default async function RolesPage() {
  const profile = await getCurrentProfile();

  if (!can(profile, P.SETTINGS_ROLES)) {
    return (
      <Page title="Roles & permissions">
        <EmptyState title="No access" description="Your role can't manage roles. Ask an admin for access." />
      </Page>
    );
  }

  const supabase = await createClient();
  const [roles, { data: holders }] = await Promise.all([
    getRolesWithPermissions(),
    supabase.from("profiles").select("role"),
  ]);
  const counts = new Map<string, number>();
  for (const h of (holders ?? []) as { role: string }[]) counts.set(h.role, (counts.get(h.role) ?? 0) + 1);

  return (
    <Page title="Roles & permissions" actions={<NewRoleButton />}>
      <RolesTable roles={roles.map((r) => ({ ...r, userCount: counts.get(r.name) ?? 0 }))} />
    </Page>
  );
}
