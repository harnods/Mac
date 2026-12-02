import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page } from "@/pixel";
import { MasterDataManager } from "@/components/employees/master-data-manager";
import { AddMasterDataButton } from "@/components/employees/add-master-data-button";
import { MasterDataFilter } from "@/components/employees/master-data-filter";
import { createJobLevel, updateJobLevel, deleteJobLevel } from "@/app/actions/employees";

export const dynamic = "force-dynamic";

export default async function JobLevelsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Job levels" actions={perms.create ? <AddMasterDataButton title="Job level" onCreate={createJobLevel} /> : undefined}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let query = supabase
    .from("job_levels")
    .select("id,name,updated_at,updater:profiles!updated_by(full_name,email)")
    .order("name");
  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  const [{ data }, { data: empRows }] = await Promise.all([
    query,
    supabase.from("employees").select("job_level_id").is("deleted_at", null),
  ]);
  const counts = new Map<string, number>();
  for (const r of (empRows ?? []) as { job_level_id: string | null }[]) {
    if (r.job_level_id) counts.set(r.job_level_id, (counts.get(r.job_level_id) ?? 0) + 1);
  }
  const items = ((data ?? []) as unknown as { id: string; name: string; updated_at: string; updater: { full_name: string | null; email: string } | null }[])
    .map((it) => ({ ...it, crew_count: counts.get(it.id) ?? 0 }));
  const isFiltered = !!q.trim();

  return (
    <Page
      title="Job levels"
      actions={perms.create ? <AddMasterDataButton title="Job level" onCreate={createJobLevel} /> : undefined}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {items.length === 0 && !isFiltered ? (
          <EmptyState
            title="No job levels"
            description="Job levels will appear here."
            action={
              perms.create ? (
                <AddMasterDataButton variant="secondary" title="Job level" onCreate={createJobLevel} />
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <MasterDataFilter label="Search job levels" title="Job level" />
            </Suspense>
            {items.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/hr/job-levels">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <MasterDataManager
                title="Job level"
                items={items}
                canCreate={perms.create}
                canEdit={perms.edit}
                canDelete={perms.delete}
                onUpdate={updateJobLevel}
                onDelete={deleteJobLevel}
              />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
