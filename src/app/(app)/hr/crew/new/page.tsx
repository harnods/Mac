import { redirect } from "next/navigation";
import { Page } from "@/pixel";
import { EmployeeForm } from "@/components/employees/employee-form";
import { getEmployeeFormData } from "@/app/actions/employees";

export const dynamic = "force-dynamic";

export default async function NewEmployeePage() {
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
