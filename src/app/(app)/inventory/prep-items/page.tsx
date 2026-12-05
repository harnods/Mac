import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms, allowedRecipeStations, canAccessRecipeStation } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { ImportItemsButton } from "@/components/inventory/import-items-button";
import { ItemsFilter } from "@/components/inventory/items-filter";
import { PrepItemsTable } from "@/components/inventory/prep-items-table";
import { ITEM_TYPE_CONFIG } from "@/lib/item-types";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type PrepItemRow = {
  id: string;
  name: string;
  unit: string;
  on_hand: number;
  reserved: number;
  updated_at: string;
  updater: Updater | null;
};

const NEW_HREF = "/inventory/prep-items/new";

export default async function PrepItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["name", "updated_at"] as const, { key: "name", dir: "asc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "prep_items");
  if (!perms.open) {
    return (
      <Page title="Prep items">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  const pageActions = isAdmin ? (
    <>
      <ImportItemsButton itemTypeSlug="prep-items" />
      <Button href={NEW_HREF} leftIcon={<Plus size={20} aria-hidden="true" />}>
        New prep item
      </Button>
    </>
  ) : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Prep items" actions={pageActions}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let itemsQuery = supabase
    .from("items")
    .select("id, name, unit, on_hand, reserved, updated_at, updater:profiles!updated_by(full_name,email)", { count: "exact" })
    .eq("type", "prep_item")
    .is("deleted_at", null)
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("id")
    .range(from, to);

  if (q.trim()) {
    itemsQuery = itemsQuery.ilike("name", `%${q.trim()}%`);
  }

  // Station scope: a prep item's station is its producing recipe's station. Hide
  // prep items whose station this role can't access (null-station = visible).
  const allowedStations = allowedRecipeStations(profile);
  if (allowedStations) {
    const { data: recs } = await supabase
      .from("recipes")
      .select("product_id, station")
      .not("product_id", "is", null)
      .not("station", "is", null);
    const hidden = (recs ?? [])
      .filter((r: { product_id: string; station: string | null }) => !canAccessRecipeStation(profile, r.station))
      .map((r: { product_id: string }) => r.product_id);
    if (hidden.length) itemsQuery = itemsQuery.not("id", "in", `(${hidden.join(",")})`);
  }

  const { data: items, count } = await itemsQuery;
  const list = (items ?? []) as unknown as PrepItemRow[];
  const isFiltered = !!q.trim();
  const config = ITEM_TYPE_CONFIG["prep-items"];

  return (
    <Page
      title="Prep items"
      actions={pageActions}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered ? (
          <EmptyState
            title="No prep items"
            description="Prep items will appear here."
            action={
              isAdmin ? (
                <Button variant="secondary" href={NEW_HREF} leftIcon={<Plus size={20} aria-hidden="true" />}>
                  New prep item
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <ItemsFilter
                categories={[]}
                label="prep items"
                itemTypeSlug="prep-items"
                columnFlags={{
                  showCategory: config.hasCategories,
                  stockMode: config.stockMode,
                  showCost: config.showCost,
                  showSellable: config.showSellable,
                  showDefaultCost: config.showDefaultCost,
                }}
              />
            </Suspense>

            {list.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href="/inventory/prep-items">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <PrepItemsTable list={list} canEdit={perms.edit} />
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
