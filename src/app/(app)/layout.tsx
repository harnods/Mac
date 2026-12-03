import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canAccessHr, isSuperRole } from "@/lib/permissions";
import { NoAccessScreen } from "@/components/no-access-screen";
import { AccountMenu } from "@/components/shell/account-menu";
import { ViewAsBanner } from "@/components/view-as-banner";
import { PerfBadge } from "@/components/perf-badge";
import { PixelShell } from "@/components/shell/pixel-shell";
import { getBusinessBrand } from "@/app/actions/business-settings";
import { crewAppUrl } from "@/lib/hosts";
import { isPlatformAdmin } from "@/lib/platform";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  // App access is per-account. Without back-office access, send them to the crew
  // app if they have it, otherwise show the no-access screen.
  if (!profile.access_backoffice) {
    if (profile.access_crew) {
      const host = ((await headers()).get("host") ?? "").toLowerCase();
      redirect(crewAppUrl(host));
    }
    return <NoAccessScreen />;
  }

  const canHr = canAccessHr(profile);

  // Roles list for the Super admin "View as" preview switcher.
  const isRealSuperAdmin = !!profile.viewingAsRole || isSuperRole(profile.role);
  let roleNames: string[] = [];
  let pendingOvertime = 0;
  if (isRealSuperAdmin || canHr) {
    const supabase = await createClient();
    if (isRealSuperAdmin) {
      const { data } = await supabase.from("roles").select("name").order("name");
      roleNames = (data ?? []).map((r: { name: string }) => r.name);
    }
    if (canHr) {
      const { count } = await supabase
        .from("overtime_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      pendingOvertime = count ?? 0;
    }
  }

  const [brand, platformAdmin] = await Promise.all([getBusinessBrand(), isPlatformAdmin()]);

  return (
    <>
      <PixelShell
        logoUrl={brand.logoUrl}
        businessName={brand.name}
        canHr={canHr}
        modules={profile.modules}
        isPlatformAdmin={platformAdmin}
        permissions={profile.permissions}
        pendingOvertime={pendingOvertime}
        banner={profile.viewingAsRole ? <ViewAsBanner role={profile.viewingAsRole} /> : undefined}
        userSlot={<AccountMenu profile={profile} roles={roleNames} viewingAsRole={profile.viewingAsRole ?? null} />}
      >
        {children}
      </PixelShell>
      <PerfBadge />
    </>
  );
}
