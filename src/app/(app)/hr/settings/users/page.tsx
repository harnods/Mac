import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { getRolesWithPermissions, getUsersWithRoles } from "@/app/actions/permissions";
import { EmptyState, Page } from "@/pixel";
import { UsersRoleTable } from "@/components/settings/users-role-table";
import { SettingsRolesTabs } from "@/components/settings/settings-roles-tabs";
import { NewUserButton } from "@/components/settings/new-user-button";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const profile = await getCurrentProfile();

  if (!can(profile, P.SETTINGS_ROLES)) {
    return (
      <Page title="Roles & permissions">
        <EmptyState title="No access" description="Your role can't manage roles. Ask an admin for access." />
      </Page>
    );
  }

  const [roles, users] = await Promise.all([
    getRolesWithPermissions(),
    getUsersWithRoles(),
  ]);

  return (
    <Page title="Roles & permissions" actions={<NewUserButton roles={roles.map((r) => r.name)} />}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
        <SettingsRolesTabs />
        <UsersRoleTable roles={roles} users={users} currentUserId={profile!.id} />
      </div>
    </Page>
  );
}
