import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page } from "@/pixel";
import { MasterDataManager } from "@/components/employees/master-data-manager";
import { AddMasterDataButton } from "@/components/employees/add-master-data-button";
import { MasterDataFilter } from "@/components/employees/master-data-filter";
import { createEmploymentStatus, updateEmploymentStatus, deleteEmploymentStatus } from "@/app/actions/employees";

export const dynamic = "force-dynamic";

export default async function EmploymentStatusesPage({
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
      <Page title="Employment type" actions={perms.create ? <AddMasterDataButton title="Employment type" onCreate={createEmploymentStatus} /> : undefined}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let query = supabase.from("employment_statuses").select("id,name,updated_at,updater:profiles!updated_by(full_name,email)").order("name");
  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  const [{ data }, { data: empRows }] = await Promise.all([
    query,
    supabase.from("employees").select("employment_status_id").is("deleted_at", null),
  ]);
  const counts = new Map<string, number>();
  for (const r of (empRows ?? []) as { employment_status_id: string | null }[]) {
    if (r.employment_status_id) counts.set(r.employment_status_id, (counts.get(r.employment_status_id) ?? 0) + 1);
  }
  const items = ((data ?? []) as unknown as { id: string; name: string; updated_at: string; updater: { full_name: string | null; email: string } | null }[])
    .map((it) => ({ ...it, crew_count: counts.get(it.id) ?? 0 }));
  const isFiltered = !!q.trim();

  return (
    <Page
      title="Employment type"
      actions={
        perms.create ? <AddMasterDataButton title="Employment type" onCreate={createEmploymentStatus} /> : undefined
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {items.length === 0 && !isFiltered ? (
          <EmptyState
            title="No employment types"
            description="Employment types will appear here."
            action={
              perms.create ? (
                <AddMasterDataButton variant="secondary" title="Employment type" onCreate={createEmploymentStatus} />
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <MasterDataFilter label="Search employment types" title="Employment type" />
            </Suspense>
            {items.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/hr/employment-statuses">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <MasterDataManager
                title="Employment type"
                items={items}
                canCreate={perms.create}
                canEdit={perms.edit}
                canDelete={perms.delete}
                defaultNames={["Permanent", "Contract", "Part-time"]}
                onUpdate={updateEmploymentStatus}
                onDelete={deleteEmploymentStatus}
              />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
