import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { getTimeOffPolicy } from "@/app/actions/time-off";
import { getPolicyCrew } from "@/app/actions/time-off";
import { TimeOffPolicyForm } from "@/components/employees/time-off-policy-form";

export const dynamic = "force-dynamic";

export default async function EditTimeOffPolicyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "time_off")) notFound();
  if (!profile) redirect("/login");
  if (!can(profile, P.EMPLOYEES_EDIT)) redirect("/hr/time-off-policies");

  const policy = await getTimeOffPolicy(id);
  if (!policy) notFound();

  return (
    <Page
      title={`Edit ${policy.name}`}
      breadcrumb={[
        { label: "Time off policies", href: "/hr/time-off-policies" },
        { label: policy.name, href: `/hr/time-off-policies/${policy.id}` },
      ]}
    >
      <TimeOffPolicyForm policy={policy} crew={await getPolicyCrew()} />
    </Page>
  );
}
