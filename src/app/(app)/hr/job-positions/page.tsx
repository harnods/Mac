import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page } from "@/pixel";
import { MasterDataManager } from "@/components/employees/master-data-manager";
import { AddMasterDataButton } from "@/components/employees/add-master-data-button";
import { MasterDataFilter } from "@/components/employees/master-data-filter";
import { createJobPosition, updateJobPosition, deleteJobPosition, createDepartment } from "@/app/actions/employees";

export const dynamic = "force-dynamic";

export default async function JobPositionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const supabase = await createClient();
  const departmentsQuery = supabase.from("departments").select("id,name").order("name");

  const addButton = (variant: "primary" | "secondary", departments: { id: string; name: string }[]) => (
    <AddMasterDataButton
      variant={variant}
      title="Job position"
      departmentOptions={departments}
      onCreateDepartment={createDepartment}
      onCreate={createJobPosition}
    />
  );

  // Add without View: no list, just the way to add.
  if (!perms.view) {
    const { data: departmentsData } = perms.create ? await departmentsQuery : { data: [] };
    const departments = (departmentsData ?? []) as { id: string; name: string }[];
    return (
      <Page title="Job positions" actions={perms.create ? addButton("primary", departments) : undefined}>
        <NoViewState />
      </Page>
    );
  }

  let query = supabase
    .from("job_positions")
    .select("id,name,department_id,updated_at,departments(id,name),updater:profiles!updated_by(full_name,email)")
    .order("name");
  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  const [{ data }, { data: empRows }, { data: departmentsData }] = await Promise.all([
    query,
    supabase.from("employees").select("job_position_id").is("deleted_at", null),
    departmentsQuery,
  ]);
  const counts = new Map<string, number>();
  for (const r of (empRows ?? []) as { job_position_id: string | null }[]) {
    if (r.job_position_id) counts.set(r.job_position_id, (counts.get(r.job_position_id) ?? 0) + 1);
  }
  const items = ((data ?? []) as unknown as { id: string; name: string; department_id: string | null; departments: { id: string; name: string } | null; updated_at: string; updater: { full_name: string | null; email: string } | null }[])
    .map((it) => ({ ...it, crew_count: counts.get(it.id) ?? 0 }));
  const departments = (departmentsData ?? []) as { id: string; name: string }[];
  const isFiltered = !!q.trim();

  return (
    <Page title="Job positions" actions={perms.create ? addButton("primary", departments) : undefined}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {items.length === 0 && !isFiltered ? (
          <EmptyState
            title="No job positions"
            description="Job positions will appear here."
            action={perms.create ? addButton("secondary", departments) : undefined}
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <MasterDataFilter label="Search job positions" title="Job position" />
            </Suspense>
            {items.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/hr/job-positions">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <MasterDataManager
                title="Job position"
                items={items}
                canCreate={perms.create}
                canEdit={perms.edit}
                canDelete={perms.delete}
                departmentOptions={departments}
                onCreateDepartment={createDepartment}
                onUpdate={updateJobPosition}
                onDelete={deleteJobPosition}
              />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
