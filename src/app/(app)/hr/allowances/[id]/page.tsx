import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Badge, Page, badgeColor } from "@/pixel";
import { getPayrollComponent } from "@/app/actions/employees";
import { activeVersion } from "@/lib/payroll-component";
import { PayrollComponentDetail } from "@/components/employees/payroll-component-detail";
import { EditPayrollComponentButton } from "@/components/employees/edit-payroll-component-button";

export const dynamic = "force-dynamic";

export default async function PayrollComponentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  if (!perms.view && perms.create) redirect("/hr/allowances");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  const { component, versions } = await getPayrollComponent(id);
  if (!component) notFound();

  const current = activeVersion(versions, today);
  const canDelete = perms.delete && !component.is_default;

  return (
    <Page
      title={component.name}
      breadcrumb={[{ label: "Payroll components", href: "/hr/allowances" }]}
      titleAdornment={component.is_default ? <Badge variant="additionalInformation" color={badgeColor("default")}>Default</Badge> : undefined}
      actions={
        perms.edit || canDelete ? (
          <EditPayrollComponentButton
            today={today}
            canEdit={perms.edit}
            canDelete={canDelete}
            prefill={{
              id: component.id,
              name: component.name,
              type: component.type,
              effective_date: current?.effective_date ?? today,
              formula_basis: current?.formula_basis ?? null,
              formula_rate: current?.formula_rate ?? null,
            }}
          />
        ) : undefined
      }
    >
      <PayrollComponentDetail component={component} versions={versions} today={today} />
    </Page>
  );
}
