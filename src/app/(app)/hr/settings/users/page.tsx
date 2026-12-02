import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { getRolesWithPermissions, getUsersWithRoles } from "@/app/actions/permissions";
import { EmptyState, Page } from "@/pixel";
import { UsersRoleTable } from "@/components/settings/users-role-table";
import { NewUserButton } from "@/components/settings/new-user-button";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const profile = await getCurrentProfile();

  if (!can(profile, P.SETTINGS_ROLES)) {
    return (
      <Page title="Users">
        <EmptyState title="No access" description="Your role can't manage roles. Ask an admin for access." />
      </Page>
    );
  }

  const [roles, users] = await Promise.all([
    getRolesWithPermissions(),
    getUsersWithRoles(),
  ]);

  return (
    <Page title="Users" actions={<NewUserButton roles={roles.filter((r) => r.access_backoffice).map((r) => r.name)} />}>
      <UsersRoleTable roles={roles} users={users} currentUserId={profile!.id} />
    </Page>
  );
}
