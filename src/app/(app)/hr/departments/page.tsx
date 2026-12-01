import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Button, EmptyState, Page } from "@/pixel";
import { MasterDataManager } from "@/components/employees/master-data-manager";
import { AddMasterDataButton } from "@/components/employees/add-master-data-button";
import { MasterDataFilter } from "@/components/employees/master-data-filter";
import { createDepartment, updateDepartment, deleteDepartment } from "@/app/actions/employees";

export const dynamic = "force-dynamic";

export default async function DepartmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const profile = await getCurrentProfile();
  const isAdmin = can(profile, P.EMPLOYEES_WRITE);
  const supabase = await createClient();

  let query = supabase.from("departments").select("id,name,updated_at,updater:profiles!updated_by(full_name,email)").order("name");
  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  const [{ data }, { data: empRows }] = await Promise.all([
    query,
    supabase.from("employees").select("department_id").is("deleted_at", null),
  ]);
  const counts = new Map<string, number>();
  for (const r of (empRows ?? []) as { department_id: string | null }[]) {
    if (r.department_id) counts.set(r.department_id, (counts.get(r.department_id) ?? 0) + 1);
  }
  const items = ((data ?? []) as unknown as { id: string; name: string; updated_at: string; updater: { full_name: string | null; email: string } | null }[])
    .map((it) => ({ ...it, crew_count: counts.get(it.id) ?? 0 }));
  const isFiltered = !!q.trim();

  return (
    <Page
      title="Departments"
      actions={isAdmin ? <AddMasterDataButton title="Department" onCreate={createDepartment} /> : undefined}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {items.length === 0 && !isFiltered ? (
          <EmptyState
            title="No departments"
            description="Departments will appear here."
            action={
              isAdmin ? (
                <AddMasterDataButton variant="secondary" title="Department" onCreate={createDepartment} />
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <MasterDataFilter label="Search departments" title="Department" />
            </Suspense>
            {items.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/hr/departments">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <MasterDataManager
                title="Department"
                items={items}
                isAdmin={isAdmin}
                onUpdate={updateDepartment}
                onDelete={deleteDepartment}
              />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
