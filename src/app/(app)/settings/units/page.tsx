import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort, sortRows } from "@/pixel";
import { AddUnitForm } from "@/components/inventory/add-unit-form";
import { UnitsFilter } from "@/components/inventory/units-filter";
import { UnitsTable, type UnitRow } from "@/components/settings/units-table";

const CONVERSION_LABEL: Record<string, string> = {
  g: "g ↔ kg",
  kg: "g ↔ kg",
  ml: "ml ↔ l",
  l: "ml ↔ l",
};

export const dynamic = "force-dynamic";

export default async function SettingsUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["code", "type", "conversion"] as const, { key: "code", dir: "asc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "units");
  if (!perms.open) {
    return (
      <Page title="Units">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Units" actions={isAdmin ? <AddUnitForm /> : undefined}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let unitsQuery = supabase
    .from("units")
    .select("code, is_system")
    .order("is_system", { ascending: false })
    .order("code");
  if (q.trim()) unitsQuery = unitsQuery.ilike("code", `%${q.trim()}%`);
  const { data: unitsData } = await unitsQuery;

  const units: UnitRow[] = ((unitsData ?? []) as { code: string; is_system: boolean }[]).map((u) => ({
    ...u,
    conversion: CONVERSION_LABEL[u.code] ?? null,
  }));
  const from = (page - 1) * PAGE_SIZE;
  // The whole list is here, so any column sorts before the page is cut.
  const sorted = sp.sort
    ? sortRows(
        units,
        (u) => (sort.key === "type" ? (u.is_system ? "System" : "Custom") : sort.key === "conversion" ? u.conversion : u.code),
        "text",
        sort.dir,
      )
    : units;
  const paged = sorted.slice(from, from + PAGE_SIZE);
  const isFiltered = !!q.trim();

  return (
    <Page title="Units" actions={isAdmin ? <AddUnitForm /> : undefined}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {units.length === 0 && !isFiltered ? (
          <EmptyState
            title="No units"
            description="Units will appear here."
            action={isAdmin ? <AddUnitForm variant="secondary" /> : undefined}
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <UnitsFilter />
            </Suspense>
            {units.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/settings/units">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <UnitsTable units={paged} canEdit={perms.edit} />
                <Suspense fallback={null}>
                  <UrlPagination page={page} total={units.length} perPage={PAGE_SIZE} />
                </Suspense>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
