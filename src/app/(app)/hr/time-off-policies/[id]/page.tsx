import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";
import { modulePerms } from "@/lib/permissions";
import { Page } from "@/pixel";
import { getPolicyCrew, getTimeOffPolicy } from "@/app/actions/time-off";
import { todayJakarta } from "@/lib/time-off";
import { TimeOffPolicyDetail, TimeOffPolicyDetailActions } from "@/components/employees/time-off-policy-detail";

export const dynamic = "force-dynamic";

export default async function TimeOffPolicyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "time_off")) notFound();
  const perms = modulePerms(profile, "employees");
  if (!perms.view) redirect("/hr/time-off-policies");

  const [policy, crew] = await Promise.all([getTimeOffPolicy(id), getPolicyCrew()]);
  if (!policy) notFound();

  return (
    <Page
      title={policy.name}
      breadcrumb={[{ label: "Time off policies", href: "/hr/time-off-policies" }]}
      actions={
        perms.edit || perms.delete ? (
          <TimeOffPolicyDetailActions policy={policy} canEdit={perms.edit} canDelete={perms.delete} />
        ) : undefined
      }
    >
      <TimeOffPolicyDetail policy={policy} crew={crew} today={todayJakarta()} />
    </Page>
  );
}
