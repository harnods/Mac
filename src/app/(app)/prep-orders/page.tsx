import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms, allowedRecipeStations, canAccessRecipeStation } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { PrepOrdersFilter } from "@/components/prep-orders/prep-orders-filter";
import { PrepOrdersTable, type PrepOrderListItem } from "@/components/prep-orders/prep-orders-table";

export const dynamic = "force-dynamic";

const LIST_PATH = "/prep-orders";
const NEW_PATH = "/prep-orders/new";

export default async function PrepOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["number", "status", "qty_to_prep", "planned_date"] as const, { key: "planned_date", dir: "desc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "prep_orders");
  if (!perms.open) {
    return (
      <Page title="Prep orders">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  const newButton = isAdmin ? (
    <Button href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
      New prep order
    </Button>
  ) : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Prep orders" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  // Use !inner join when searching by product name so PostgREST can push the filter to the join
  const productJoin = q.trim()
    ? "product:items!product_id!inner(id,name)"
    : "product:items!product_id(id,name)";

  let query = supabase
    .from("prep_orders")
    .select(`id, number, status, target_qty, qty_to_prep, unit, planned_date, ${productJoin}, creator:profiles!created_by(full_name,email)`, { count: "exact" })
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("number", { ascending: false })
    .range(from, to);

  if (q.trim()) query = query.ilike("items.name", `%${q.trim()}%`);

  // Station scope: hide prep orders whose recipe is outside this role's station.
  const allowedStations = allowedRecipeStations(profile);
  if (allowedStations) {
    const { data: recs } = await supabase.from("recipes").select("id, station").not("station", "is", null);
    const hidden = (recs ?? [])
      .filter((r: { id: string; station: string | null }) => !canAccessRecipeStation(profile, r.station))
      .map((r: { id: string }) => r.id);
    if (hidden.length) query = query.not("recipe_id", "in", `(${hidden.join(",")})`);
  }

  const { data, count } = await query;
  const list = (data ?? []) as unknown as PrepOrderListItem[];
  const isFiltered = !!q.trim();

  return (
    <Page
      title="Prep orders"
      actions={newButton}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered && page === 1 ? (
          <EmptyState
            title="No prep orders"
            description="Prep orders will appear here."
            action={
              isAdmin ? (
                <Button variant="secondary" href={NEW_PATH} leftIcon={<Plus size={20} aria-hidden="true" />}>
                  New prep order
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <PrepOrdersFilter />
            </Suspense>
            {list.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href={LIST_PATH}>
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <PrepOrdersTable list={list} />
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
