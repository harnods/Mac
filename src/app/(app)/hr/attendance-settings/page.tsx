import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Page } from "@/pixel";
import { getAttendanceSettings } from "@/app/actions/attendance";
import { AttendanceSettingsView, EditAttendanceSettingsButton } from "@/components/employees/attendance-settings-view";

export const dynamic = "force-dynamic";

export default async function AttendanceSettingsPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  // Add without View: there is nothing to add here, and the settings stay hidden.
  if (!perms.view) {
    return (
      <Page title="Attendance settings">
        <NoViewState />
      </Page>
    );
  }
  const settings = await getAttendanceSettings();

  return (
    <Page
      title="Attendance settings"
      actions={perms.edit && settings ? <EditAttendanceSettingsButton settings={settings} /> : undefined}
    >
      <AttendanceSettingsView settings={settings} />
    </Page>
  );
}
