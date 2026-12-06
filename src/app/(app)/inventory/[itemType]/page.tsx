import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { canViewCost, itemPerms, allowedRecipeStations, type RecipeStationKey } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, Page } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { UrlPagination } from "@/pixel";
import { EmptyState } from "@/pixel";
import { ItemsFilter } from "@/components/inventory/items-filter";
import { ItemBulkTable } from "@/components/inventory/item-bulk-table";
import { ImportItemsButton } from "@/components/inventory/import-items-button";
import { ProductMoreActions } from "@/components/inventory/product-more-actions";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug } from "@/lib/item-types";
import type { Category, ItemWithCategory } from "@/lib/supabase/types";
import { parsePageSize, parseSort } from "@/pixel";

export const dynamic = "force-dynamic";


export default async function ItemTypePage({
  params,
  searchParams,
}: {
  params: Promise<{ itemType: string }>;
  searchParams: Promise<{ q?: string; cat?: string; status?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const { itemType } = await params;
  const sp = await searchParams;
  const { q = "", cat, status, page: rawPageStr, size: rawSizeStr } = sp;
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const config = ITEM_TYPE_CONFIG[itemType as ItemTypeSlug];
  if (!config) notFound();

  const profile = await getCurrentProfile();
  const perms = itemPerms(profile, config.dbType);
  if (!perms.open) {
    return (
      <Page title={config.label}>
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  const entity = config.singular.toLowerCase();
  const entities = config.label.toLowerCase();
  const newHref = `/inventory/${itemType}/new`;
  // Products: the menu book, A4 pages to save as PDF for customers who book.
  const menuBook =
    config.dbType === "product" && perms.view ? (
      <Button variant="secondary" href="/menu-book" target="_blank" rel="noopener">
        Menu book
      </Button>
    ) : null;
  // At most two buttons in the title: with the menu book too (products), Import
  // and Menu book move into the ⋯ beside the primary button.
  const pageActions = isAdmin ? (
    <>
      {!menuBook && <ImportItemsButton itemTypeSlug={itemType as ItemTypeSlug} />}
      <Button
        href={newHref}
        leftIcon={<Plus size={20} aria-hidden="true" />}
      >
        New {entity}
      </Button>
      {menuBook && <ProductMoreActions itemTypeSlug={itemType as ItemTypeSlug} canImport showMenuBook />}
    </>
  ) : (menuBook ?? undefined);
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title={config.label} actions={pageActions}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();
  // Cost is confidential — only the Super admin role may see it. Non-super-admins
  // get the cost columns hidden AND the values stripped from the payload below.
  const viewCost = canViewCost(profile);
  const showCost = config.showCost && viewCost;
  const showDefaultCost = config.showDefaultCost && viewCost;
  const statusFilter = config.dbType === "product" && (status === "active" || status === "draft" || status === "archived") ? status : null;
  const isFiltered = !!q.trim() || !!cat || !!statusFilter;
  // Sorted on the server, by a column of items (?sort=&dir=). Cost columns
  // only for a role that may see cost, so the order can't leak it.
  const sortKeys = [
    "name", "sku", "brand", "on_hand", "reserved", "is_sellable", "sell_price", "is_addon", "updated_at",
    ...(viewCost ? (["last_purchase_cost", "avg_purchase_cost", "default_purchase_cost"] as const) : []),
  ] as const;
  const sort = parseSort(sp, sortKeys, { key: "name", dir: "asc" });

  let query = supabase
    .from("items")
    .select("*, categories(id,name), location:stations!items_location_id_fkey(id,name), updater:profiles!updated_by(full_name,email), item_unit_conversions(from_unit, factor, to_unit)", { count: "exact" })
    .is("deleted_at", null)
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("id")
    .range(from, to);

  // The Products list also surfaces prep items that have been put up for sale.
  if (config.dbType === "product") {
    query = query.or("type.eq.product,and(type.eq.prep_item,is_sellable.eq.true)");
  } else {
    query = query.eq("type", config.dbType);
  }

  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  if (cat) query = query.eq("category_id", cat);
  // Archived products stay out of the list unless the Status filter asks for them.
  if (config.dbType === "product") {
    query = statusFilter ? query.eq("status", statusFilter) : query.neq("status", "archived");
  }

  // For products, resolve their linked product-recipes up front (with station) so
  // we can badge them AND hide products whose recipe station this role can't
  // access (e.g. a kitchen-only role never sees bar/drink products).
  const productRecipes: { product_id: string; station: string | null }[] =
    config.dbType === "product"
      ? ((
          await supabase
            .from("recipes")
            .select("product_id, station")
            .eq("recipe_type", "product")
            .is("variant_id", null)
            .not("product_id", "is", null)
        ).data ?? [])
      : [];

  const allowedStations = allowedRecipeStations(profile);
  if (config.dbType === "product" && allowedStations) {
    const hidden = productRecipes
      .filter((r) => r.station != null && !allowedStations.includes(r.station as RecipeStationKey))
      .map((r) => r.product_id);
    if (hidden.length) query = query.not("id", "in", `(${hidden.join(",")})`);
  }

  const [{ data: items, count }, { data: categories }, { data: locationsData }, { data: suppliersData }, { data: stationRows }] = await Promise.all([
    query,
    config.hasCategories
      ? supabase.from("categories").select("id,name").eq("type", config.dbType).order("name")
      : Promise.resolve({ data: [] }),
    config.dbType === "supply"
      ? supabase.from("stations").select("id,name").order("name")
      : Promise.resolve({ data: [] }),
    // Supplier picker for "Add supplier" (row + bulk) — ingredients only.
    config.dbType === "ingredient" && perms.edit
      ? supabase.from("suppliers").select("id,name").order("name")
      : Promise.resolve({ data: null }),
    config.dbType === "product"
      ? supabase.from("stations").select("name,code")
      : Promise.resolve({ data: [] }),
  ]);
  const stationNames: Record<string, string> = Object.fromEntries(
    ((stationRows ?? []) as { name: string; code: string }[]).map((s) => [s.code, s.name]),
  );

  const rawList = (items ?? []) as ItemWithCategory[];
  // Never send cost fields to a client that isn't allowed to view them.
  const list: ItemWithCategory[] = viewCost
    ? rawList
    : rawList.map((it) => ({
        ...it,
        last_purchase_cost: null,
        avg_purchase_cost: null,
        default_purchase_cost: null,
        default_purchase_cost_unit: null,
      }));
  const cats = (categories ?? []) as Category[];
  const locs = (locationsData ?? []) as { id: string; name: string }[];
  const linkedRecipeProductIds = new Set(productRecipes.map((r) => r.product_id));

  return (
    <Page
      title={config.label}
      actions={pageActions}
    >
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>

      {list.length === 0 && !isFiltered ? (
        // First run: no data at all (rule/empty-state-structure).
        <EmptyState
          title={`No ${entities}`}
          description={`${config.label} will appear here.`}
          action={
            isAdmin ? (
              <Button
                variant="secondary"
                href={newHref}
                leftIcon={<Plus size={20} aria-hidden="true" />}
              >
                New {entity}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <Suspense fallback={null}>
            <ItemsFilter
              categories={cats}
              label={entities}
              itemTypeSlug={itemType as ItemTypeSlug}
              showStatus={config.dbType === "product"}
              columnFlags={{
                showBrand: config.dbType === "supply",
                showCategory: config.hasCategories,
                showLocation: config.dbType === "supply",
                stockMode: config.stockMode,
                showCost,
                showSellable: config.showSellable,
                showDefaultCost,
                hasRecipeColumn: config.dbType === "product",
              }}
            />
          </Suspense>

          {list.length === 0 ? (
            // Filtered to nothing: different copy + a way back.
            <EmptyState
              inline
              title="No results found"
              description="Try another search or category."
              action={
                <Button variant="secondary" href={`/inventory/${itemType}`}>
                  Clear all filters
                </Button>
              }
            />
          ) : (
            <div>
              <ItemBulkTable
                stationNames={stationNames}
                items={list}
                categories={cats}
                locations={locs}
                canEdit={perms.edit}
                canDelete={perms.delete}
                itemTypeSlug={itemType as ItemTypeSlug}
                showPhoto={config.showPhoto}
                showBrand={config.dbType === "supply"}
                showCategory={config.hasCategories}
                showLocation={config.dbType === "supply"}
                stockMode={config.stockMode}
                showCost={showCost}
                showSellable={config.showSellable}
                showDefaultCost={showDefaultCost}
                linkedRecipeProductIds={config.dbType === "product" ? linkedRecipeProductIds : undefined}
                suppliers={(suppliersData as { id: string; name: string }[] | null) ?? undefined}
              />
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
