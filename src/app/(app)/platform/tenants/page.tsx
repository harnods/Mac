import { Page } from "@/pixel";
import { getPlatformTenants } from "@/app/actions/platform";
import { TenantsTable } from "@/components/platform/tenants-table";
import { NewTenantButton } from "@/components/platform/new-tenant-button";

export default async function PlatformTenantsPage() {
  const tenants = await getPlatformTenants();
  return (
    <Page title="Tenants" actions={<NewTenantButton />}>
      <TenantsTable tenants={tenants} />
    </Page>
  );
}
