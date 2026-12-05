import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort, sortRows } from "@/pixel";
import { AddLocationForm } from "@/components/inventory/add-location-form";
import { LocationsFilter } from "@/components/inventory/locations-filter";
import { LocationsTable, type LocationRow } from "@/components/settings/locations-table";
import type { Location } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function SettingsLocationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["name", "items"] as const, { key: "name", dir: "asc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "locations");
  if (!perms.open) {
    return (
      <Page title="Stations">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Stations" actions={isAdmin ? <AddLocationForm /> : undefined}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let query = supabase.from("stations").select("id, name, code").order("name");
  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);

  const [{ data: locData }, { data: itemRows }] = await Promise.all([
    query,
    supabase.from("items").select("location_id, station").or("location_id.not.is.null,station.not.is.null").is("deleted_at", null),
  ]);

  // Items placed at a station (assets) or made there (products), by id / code.
  const counts: Record<string, number> = {};
  for (const row of (itemRows ?? []) as { location_id: string | null; station: string | null }[]) {
    if (row.location_id) counts[row.location_id] = (counts[row.location_id] ?? 0) + 1;
    if (row.station) counts[`code:${row.station}`] = (counts[`code:${row.station}`] ?? 0) + 1;
  }

  const locations = ((locData ?? []) as (Pick<Location, "id" | "name"> & { code: string })[]).map((l) => ({
    id: l.id,
    name: l.name,
    itemCount: (counts[l.id] ?? 0) + (counts[`code:${l.code}`] ?? 0),
  })) satisfies LocationRow[];

  const from = (page - 1) * PAGE_SIZE;
  // The whole list is here, so any column sorts before the page is cut.
  const sorted = sp.sort
    ? sortRows(locations, (l) => (sort.key === "items" ? l.itemCount : l.name), sort.key === "items" ? "number" : "text", sort.dir)
    : locations;
  const paged = sorted.slice(from, from + PAGE_SIZE);
  const isFiltered = !!q.trim();

  return (
    <Page title="Stations" actions={isAdmin ? <AddLocationForm /> : undefined}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {locations.length === 0 && !isFiltered ? (
          <EmptyState
            title="No stations"
            description="Stations will appear here."
            action={isAdmin ? <AddLocationForm variant="secondary" /> : undefined}
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <LocationsFilter />
            </Suspense>
            {locations.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/settings/stations">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <LocationsTable locations={paged} canEdit={perms.edit} canDelete={perms.delete} />
                <Suspense fallback={null}>
                  <UrlPagination page={page} total={locations.length} perPage={PAGE_SIZE} />
                </Suspense>
              </div>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
