import { Page } from "@/pixel";
import { getPlatformTenants, getPlatformUsers } from "@/app/actions/platform";
import { PlatformUsersTable } from "@/components/platform/platform-users-table";

export default async function PlatformUsersPage() {
  const [tenants, users] = await Promise.all([getPlatformTenants(), getPlatformUsers()]);
  return (
    <Page title="Users">
      <PlatformUsersTable users={users} tenants={tenants.map((t) => ({ id: t.id, name: t.name }))} basePath="/platform/users" />
    </Page>
  );
}
