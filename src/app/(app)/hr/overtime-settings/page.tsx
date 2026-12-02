import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, FilterBar, Page, UrlSearchInput } from "@/pixel";
import { getOvertimeCompensations, getUsedOvertimeCompensationIds } from "@/app/actions/overtime";
import { OvertimeCompManager, type OvertimeRow } from "@/components/employees/overtime-comp-manager";
import { AddOvertimeCompButton } from "@/components/employees/add-overtime-comp-button";

export const dynamic = "force-dynamic";

export default async function OvertimeSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const supabase = await createClient();
  const jobLevelsQuery = supabase.from("job_levels").select("id,name").order("name");

  // Add without View: no list, just the way to add.
  if (!perms.view) {
    const { data: levelData } = perms.create ? await jobLevelsQuery : { data: [] };
    const jobLevels = (levelData ?? []) as { id: string; name: string }[];
    return (
      <Page
        title="Overtime settings"
        actions={perms.create ? <AddOvertimeCompButton jobLevels={jobLevels} today={today} /> : undefined}
      >
        <NoViewState />
      </Page>
    );
  }

  const [{ compensations, versions }, { data: levelData }] = await Promise.all([
    getOvertimeCompensations(),
    jobLevelsQuery,
  ]);
  const jobLevels = (levelData ?? []) as { id: string; name: string }[];
  const levelName = (id: string | null) => (id ? jobLevels.find((l) => l.id === id)?.name ?? null : null);

  const all: OvertimeRow[] = compensations.map((compensation) => ({
    compensation,
    versions: versions.filter((v) => v.compensation_id === compensation.id),
    jobLevelName: levelName(compensation.job_level_id),
  }));
  const needle = q.trim().toLowerCase();
  const items = needle ? all.filter((r) => r.compensation.name.toLowerCase().includes(needle)) : all;

  return (
    <Page
      title="Overtime settings"
      actions={perms.create ? <AddOvertimeCompButton jobLevels={jobLevels} today={today} /> : undefined}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {all.length === 0 ? (
          <EmptyState
            title="No overtime compensation"
            description="Overtime compensation will appear here."
            action={
              perms.create ? <AddOvertimeCompButton jobLevels={jobLevels} today={today} variant="secondary" /> : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <FilterBar right={<UrlSearchInput label="Search overtime" />} />
            </Suspense>
            {items.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/hr/overtime-settings">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <OvertimeCompManager
                items={items}
                jobLevels={jobLevels}
                canEdit={perms.edit}
                canDelete={perms.delete}
                usedIds={perms.delete ? await getUsedOvertimeCompensationIds() : []}
                today={today}
              />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
