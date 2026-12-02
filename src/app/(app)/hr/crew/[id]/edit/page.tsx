import { notFound, redirect } from "next/navigation";
import { Page } from "@/pixel";
import { EmployeeForm } from "@/components/employees/employee-form";
import { getEmployeeFormData } from "@/app/actions/employees";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function EditEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!can(profile, P.EMPLOYEES_EDIT)) redirect(`/hr/crew/${id}`);
  const formData = await getEmployeeFormData(id);

  if (!formData || !formData.employee) notFound();

  return (
    <Page
      title="Edit crew"
      breadcrumb={[
        { label: "Crew", href: "/hr/crew" },
        { label: formData.employee.name, href: `/hr/crew/${id}` },
      ]}
    >
      <EmployeeForm
        departments={formData.departments}
        jobPositions={formData.jobPositions}
        employmentStatuses={formData.employmentStatuses}
        jobLevels={formData.jobLevels}
        allowances={formData.allowances}
        formulaComponentIds={formData.formulaComponentIds}
        employee={formData.employee}
      />
    </Page>
  );
}
