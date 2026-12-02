import { redirect } from "next/navigation";
import { Page } from "@/pixel";
import { EmployeeForm } from "@/components/employees/employee-form";
import { getEmployeeFormData } from "@/app/actions/employees";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function NewEmployeePage() {
  const profile = await getCurrentProfile();
  if (!can(profile, P.EMPLOYEES_CREATE)) redirect("/hr/crew");
  const formData = await getEmployeeFormData();
  if (!formData) redirect("/hr/crew");

  return (
    <Page title="New crew" breadcrumb={[{ label: "Crew", href: "/hr/crew" }]}>
      <EmployeeForm
        departments={formData.departments}
        jobPositions={formData.jobPositions}
        employmentStatuses={formData.employmentStatuses}
        jobLevels={formData.jobLevels}
        allowances={formData.allowances}
        formulaComponentIds={formData.formulaComponentIds}
      />
    </Page>
  );
}
