import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Page } from "@/pixel";
import { NewShiftButton, ShiftsManager } from "@/components/employees/shifts-manager";
import type { Shift } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function ShiftsPage() {
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const newButton = perms.create ? <NewShiftButton /> : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Shifts" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  const { data } = await supabase
    .from("shifts")
    .select("id,name,start_time,end_time,break_minutes,active,updated_by,updated_at")
    .order("start_time");
  const shifts = (data ?? []) as Shift[];

  return (
    <Page title="Shifts" actions={newButton}>
      <ShiftsManager shifts={shifts} canCreate={perms.create} canEdit={perms.edit} canDelete={perms.delete} />
    </Page>
  );
}
