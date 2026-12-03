import { notFound } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { can, P, PERMISSION_LABELS, PERMISSION_MODULES, roleLabel, withStationPermissions } from "@/lib/permissions";
import { getStations } from "@/lib/stations-server";
import { getRolesWithPermissions } from "@/app/actions/permissions";
import { EmptyState, Page } from "@/pixel";
import { RoleAccessEditor } from "@/components/settings/role-permissions-editor";

export const dynamic = "force-dynamic";

/** One role: its back-office access and permissions, saved as you change them. */
export default async function RoleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();

  if (!can(profile, P.SETTINGS_ROLES)) {
    return (
      <Page title="Roles & permissions">
        <EmptyState title="No access" description="Your role can't manage roles. Ask an admin for access." />
      </Page>
    );
  }

  const role = (await getRolesWithPermissions()).find((r) => r.id === id);
  if (!role) notFound();


  // One "Limit to <station> recipes" key per station (Settings > Stations).
  const stationPerms = withStationPermissions(await getStations());

  return (
    <Page
      title={roleLabel(role.name)}
      breadcrumb={[{ label: "Roles & permissions", href: "/hr/settings/roles" }]}
    >
      <RoleAccessEditor
        role={role}
        permissionModules={stationPerms.modules as unknown as typeof PERMISSION_MODULES}
        permissionLabels={stationPerms.labels as typeof PERMISSION_LABELS}
      />
    </Page>
  );
}
