import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Page } from "@/pixel";
import { getOvertimeCompensation, getUsedOvertimeCompensationIds } from "@/app/actions/overtime";
import { activeOvertimeVersion } from "@/lib/overtime";
import { OvertimeCompDetail } from "@/components/employees/overtime-comp-detail";
import { EditOvertimeCompButton } from "@/components/employees/edit-overtime-comp-button";

export const dynamic = "force-dynamic";

export default async function OvertimeCompDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  if (!perms.view && perms.create) redirect("/hr/overtime-settings");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const supabase = await createClient();

  const [{ compensation, versions }, { data: levelData }] = await Promise.all([
    getOvertimeCompensation(id),
    supabase.from("job_levels").select("id,name").order("name"),
  ]);
  if (!compensation) notFound();

  const jobLevels = (levelData ?? []) as { id: string; name: string }[];
  const jobLevelName = compensation.job_level_id
    ? jobLevels.find((l) => l.id === compensation.job_level_id)?.name ?? null
    : null;
  const current = activeOvertimeVersion(versions, today);
  // Once a payroll run has used it, the setting can't be deleted.
  const usedInPayroll = perms.delete && (await getUsedOvertimeCompensationIds()).includes(compensation.id);
  const canDelete = perms.delete && !usedInPayroll;

  return (
    <Page
      title={compensation.name}
      breadcrumb={[{ label: "Overtime settings", href: "/hr/overtime-settings" }]}
      actions={
        perms.edit || canDelete ? (
          <EditOvertimeCompButton
            jobLevels={jobLevels}
            today={today}
            canEdit={perms.edit}
            canDelete={canDelete}
            prefill={{
              id: compensation.id,
              name: compensation.name,
              job_level_id: compensation.job_level_id,
              amount_per_hour: current?.amount_per_hour ?? 0,
              cap_hours: current?.cap_hours ?? true,
              max_hours_per_day: current?.max_hours_per_day ?? 4.5,
              effective_date: current?.effective_date ?? today,
            }}
          />
        ) : undefined
      }
    >
      <OvertimeCompDetail compensation={compensation} versions={versions} jobLevelName={jobLevelName} today={today} />
    </Page>
  );
}
