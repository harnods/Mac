import { getCurrentProfile } from "@/lib/auth";
import { can, P, PERMISSION_MODULES, PERMISSION_LABELS } from "@/lib/permissions";
import { getRolesWithPermissions, getUsersWithRoles } from "@/app/actions/permissions";
import { EmptyState, Page } from "@/pixel";
import { NewRoleButton, RolePermissionsEditor } from "@/components/settings/role-permissions-editor";
import { SettingsRolesTabs } from "@/components/settings/settings-roles-tabs";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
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
    <Page title="Roles & permissions" actions={<NewRoleButton />}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
        <SettingsRolesTabs />
        <RolePermissionsEditor
          roles={roles}
          users={users}
          permissionModules={PERMISSION_MODULES}
          permissionLabels={PERMISSION_LABELS}
        />
      </div>
    </Page>
  );
}
