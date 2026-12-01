import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Button, EmptyState, FilterBar, Page, UrlSearchInput } from "@/pixel";
import { getOvertimeCompensations } from "@/app/actions/overtime";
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
  const isAdmin = can(profile, P.EMPLOYEES_WRITE);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const supabase = await createClient();

  const [{ compensations, versions }, { data: levelData }] = await Promise.all([
    getOvertimeCompensations(),
    supabase.from("job_levels").select("id,name").order("name"),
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
      actions={isAdmin ? <AddOvertimeCompButton jobLevels={jobLevels} today={today} /> : undefined}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {all.length === 0 ? (
          <EmptyState
            title="No overtime compensation"
            description="Overtime compensation will appear here."
            action={
              isAdmin ? <AddOvertimeCompButton jobLevels={jobLevels} today={today} variant="secondary" /> : undefined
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
              <OvertimeCompManager items={items} jobLevels={jobLevels} isAdmin={isAdmin} today={today} />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
