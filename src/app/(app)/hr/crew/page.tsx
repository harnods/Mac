import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { EmployeesFilter } from "@/components/employees/employees-filter";
import { EmployeeTable } from "@/components/employees/employee-table";
import type { EmployeeWithRelations } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; dept?: string; status?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", dept, status = "active", page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["name", "join_date", "last_day", "updated_at"] as const, { key: "name", dir: "asc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "employees");
  const newButton = (variant: "primary" | "secondary") => (
    <Button variant={variant} href="/hr/crew/new" leftIcon={<Plus size={20} aria-hidden="true" />}>
      New crew
    </Button>
  );
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Crew" actions={perms.create ? newButton("primary") : undefined}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();
  const isFiltered = !!q.trim() || !!dept || status !== "active";

  const [{ data: items, count }, { data: departmentsData }] = await Promise.all([
    (() => {
      let query = supabase
        .from("employees")
        .select(
          "*, departments(id,name), job_positions(id,name), job_levels(id,name), employment_statuses(id,name), updater:profiles!updated_by(full_name,email), mac_user:profiles!user_id(id,email,role,is_owner)",
          { count: "exact" },
        )
        .is("deleted_at", null)
        .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
        .order("id")
        .range(from, to);
      if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
      if (dept) query = query.eq("department_id", dept);
      if (status === "active") query = query.is("termination_date", null).eq("active", true);
      else if (status === "inactive") query = query.is("termination_date", null).eq("active", false);
      else if (status === "resigned") query = query.not("termination_date", "is", null);
      return query;
    })(),
    supabase.from("departments").select("id,name").order("name"),
  ]);

  const list = (items ?? []) as EmployeeWithRelations[];
  const departments = (departmentsData ?? []) as { id: string; name: string }[];

  return (
    <Page title="Crew" actions={perms.create ? newButton("primary") : undefined}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered ? (
          // First run: no crew at all (rule/empty-state-structure).
          <EmptyState
            title="No crew"
            description="Crew will appear here."
            action={perms.create ? newButton("secondary") : undefined}
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <EmployeesFilter departments={departments} />
            </Suspense>

            {list.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search, department or status."
                action={
                  <Button variant="secondary" href="/hr/crew">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <EmployeeTable list={list} canEdit={perms.edit} canDelete={perms.delete} showLastDay={status === "resigned"} />
                <Suspense fallback={null}>
                  <UrlPagination page={page} total={count ?? 0} perPage={PAGE_SIZE} />
                </Suspense>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
