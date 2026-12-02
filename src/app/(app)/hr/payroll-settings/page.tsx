import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Page } from "@/pixel";
import { getPayrollSettingsVersions } from "@/app/actions/payroll";
import { activeSettingsVersion } from "@/lib/payroll-settings";
import { PayrollSettingsDetail } from "@/components/employees/payroll-settings-detail";
import { EditPayrollSettingsButton } from "@/components/employees/edit-payroll-settings-button";

export const dynamic = "force-dynamic";

export default async function PayrollSettingsPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  // Add without View: there is nothing to add here, and the settings stay hidden.
  if (!perms.view) {
    return (
      <Page title="Payroll settings">
        <NoViewState />
      </Page>
    );
  }
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const versions = await getPayrollSettingsVersions();
  const current = activeSettingsVersion(versions, today);

  return (
    <Page
      title="Payroll settings"
      actions={
        perms.edit ? (
          <EditPayrollSettingsButton
            today={today}
            prefill={{
              effective_date: current?.effective_date ?? today,
              cutoff_start_day: current?.cutoff_start_day ?? 21,
              cutoff_end_day: current?.cutoff_end_day ?? 20,
              payday: current?.payday ?? 27,
              daily_allowance_by_attendance: current?.daily_allowance_by_attendance ?? true,
              deduct_absence_from_salary: current?.deduct_absence_from_salary ?? false,
            }}
          />
        ) : undefined
      }
    >
      <PayrollSettingsDetail versions={versions} today={today} />
    </Page>
  );
}
