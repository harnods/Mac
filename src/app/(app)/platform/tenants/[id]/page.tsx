import { notFound } from "next/navigation";
import { DetailBody, DetailSection, InfoList, Page } from "@/pixel";
import { getPlatformTenants, getPlatformUsers } from "@/app/actions/platform";
import { TenantModules } from "@/components/platform/tenant-modules";
import { PlatformUsersTable } from "@/components/platform/platform-users-table";
import { formatDate } from "@/lib/format";

export default async function PlatformTenantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [tenants, users] = await Promise.all([getPlatformTenants(), getPlatformUsers(id)]);
  const tenant = tenants.find((t) => t.id === id);
  if (!tenant) notFound();

  return (
    <Page title={tenant.name} breadcrumb={[{ label: "Tenants", href: "/platform/tenants" }, { label: tenant.name }]}>
      <DetailBody>
        <DetailSection title="Details">
          <InfoList
            rows={[
              { label: "Business name", value: tenant.name },
              { label: "Short name", value: tenant.slug },
              { label: "Created", value: formatDate(tenant.created_at) },
              { label: "Active users", value: tenant.userCount },
            ]}
          />
        </DetailSection>
        <DetailSection title="Modules">
          <TenantModules tenantId={tenant.id} modules={tenant.modules} />
        </DetailSection>
        <DetailSection title="Users">
          <PlatformUsersTable users={users} basePath={`/platform/tenants/${tenant.id}`} />
        </DetailSection>
      </DetailBody>
    </Page>
  );
}
