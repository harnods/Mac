import { Suspense } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Banner, Button, EmptyState, FilterBar, Page, UrlSearchInput } from "@/pixel";
import { getOvertimeCoverage, getOvertimeCompensations, getOvertimeCriteriaOptions, getUsedOvertimeCompensationIds } from "@/app/actions/overtime";
import { overtimeAppliesTo } from "@/lib/overtime";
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

  // Add without View: no list, just the way to add.
  if (!perms.view) {
    const options = await getOvertimeCriteriaOptions();
    return (
      <Page
        title="Overtime settings"
        actions={perms.create ? <AddOvertimeCompButton options={options} today={today} /> : undefined}
      >
        <NoViewState />
      </Page>
    );
  }

  const [{ compensations, versions }, options] = await Promise.all([getOvertimeCompensations(), getOvertimeCriteriaOptions()]);
  // Crew no setting applies to get no overtime pay: surface them.
  const { bySetting, uncovered } = await getOvertimeCoverage(compensations);

  const all: OvertimeRow[] = compensations.map((compensation) => ({
    compensation,
    versions: versions.filter((v) => v.compensation_id === compensation.id),
    appliesTo: overtimeAppliesTo(compensation, options),
    crewCount: bySetting[compensation.id]?.length ?? 0,
  }));
  const needle = q.trim().toLowerCase();
  const items = needle ? all.filter((r) => r.compensation.name.toLowerCase().includes(needle)) : all;

  return (
    <Page
      title="Overtime settings"
      actions={perms.create ? <AddOvertimeCompButton options={options} today={today} /> : undefined}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {uncovered.length > 0 && (
          <Banner
            variant="warning"
            title={`${uncovered.length} crew ${uncovered.length === 1 ? "isn't" : "aren't"} covered by any overtime setting`}
          >
            They get no overtime pay: {uncovered.map((c) => c.name).join(", ")}. Add a setting that applies to them, or one
            with no criteria for all crew.
          </Banner>
        )}
        {all.length === 0 ? (
          <EmptyState
            title="No overtime compensation"
            description="Overtime compensation will appear here."
            action={
              perms.create ? <AddOvertimeCompButton options={options} today={today} variant="secondary" /> : undefined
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
                options={options}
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
