import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { hasModule } from "@/lib/modules";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { getPolicyCrew } from "@/app/actions/time-off";
import { TimeOffPolicyForm } from "@/components/employees/time-off-policy-form";

export const dynamic = "force-dynamic";

export default async function NewTimeOffPolicyPage() {
  const profile = await getCurrentProfile();
  if (!hasModule(profile?.modules, "time_off")) notFound();
  if (!profile) redirect("/login");
  if (!can(profile, P.EMPLOYEES_CREATE)) redirect("/hr/time-off-policies");

  return (
    <Page title="New time off policy" breadcrumb={[{ label: "Time off policies", href: "/hr/time-off-policies" }]}>
      <TimeOffPolicyForm crew={await getPolicyCrew()} />
    </Page>
  );
}
