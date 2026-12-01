import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, canViewCost, itemWritePermission, itemReadPermission, allowedRecipeStations, type RecipeStationKey } from "@/lib/permissions";
import { AccessDenied } from "@/components/access-denied";
import { Icon } from "@/components/pixel";
import { Plus } from "@/components/pixel/icons";
import { PageTitleActions } from "@/components/shell/page-title-actions";
import { LinkButton } from "@/components/shell/link-button";
import { UrlPagination } from "@/components/shell/url-pagination";
import { EmptyState } from "@/components/app-ui/empty-state";
import { ItemsFilter } from "@/components/inventory/items-filter";
import { ItemBulkTable } from "@/components/inventory/item-bulk-table";
import { ImportItemsButton } from "@/components/inventory/import-items-button";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug } from "@/lib/item-types";
import type { Category, ItemWithCategory } from "@/lib/supabase/types";
import { parsePageSize } from "@/components/ui/pagination-bar";

export const dynamic = "force-dynamic";


export default async function ItemTypePage({
  params,
  searchParams,
}: {
  params: Promise<{ itemType: string }>;
  searchParams: Promise<{ q?: string; cat?: string; page?: string; size?: string }>;
}) {
  const { itemType } = await params;
  const { q = "", cat, page: rawPageStr, size: rawSizeStr } = await searchParams;
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const config = ITEM_TYPE_CONFIG[itemType as ItemTypeSlug];
  if (!config) notFound();

  const profile = await getCurrentProfile();
  if (!can(profile, itemReadPermission(config.dbType))) return <AccessDenied label={config.label} />;
  const supabase = await createClient();
  const isAdmin = can(profile, itemWritePermission(config.dbType));
  // Cost is confidential — only the Super admin role may see it. Non-super-admins
  // get the cost columns hidden AND the values stripped from the payload below.
  const viewCost = canViewCost(profile);
  const showCost = config.showCost && viewCost;
  const showDefaultCost = config.showDefaultCost && viewCost;
  const isFiltered = !!q.trim() || !!cat;

  let query = supabase
    .from("items")
    .select("*, categories(id,name), location:locations(id,name), updater:profiles!updated_by(full_name,email), item_unit_conversions(from_unit, factor, to_unit)", { count: "exact" })
    .is("deleted_at", null)
    .order("name")
    .range(from, to);

  // The Products list also surfaces prep items that have been put up for sale.
  if (config.dbType === "product") {
    query = query.or("type.eq.product,and(type.eq.prep_item,is_sellable.eq.true)");
  } else {
    query = query.eq("type", config.dbType);
  }

  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  if (cat) query = query.eq("category_id", cat);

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

  const [{ data: items, count }, { data: categories }, { data: locationsData }, { data: suppliersData }] = await Promise.all([
    query,
    config.hasCategories
      ? supabase.from("categories").select("id,name").eq("type", config.dbType).order("name")
      : Promise.resolve({ data: [] }),
    config.dbType === "supply"
      ? supabase.from("locations").select("id,name").order("name")
      : Promise.resolve({ data: [] }),
    // Supplier picker for "Add supplier" (row + bulk) — ingredients only.
    config.dbType === "ingredient" && isAdmin
      ? supabase.from("suppliers").select("id,name").order("name")
      : Promise.resolve({ data: null }),
  ]);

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
  const entity = config.singular.toLowerCase();
  const entities = config.label.toLowerCase();
  const newHref = `/inventory/${itemType}/new`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      {isAdmin && (
        <PageTitleActions>
          <ImportItemsButton itemTypeSlug={itemType as ItemTypeSlug} />
          <LinkButton
            href={newHref}
            leftIcon={
              <Icon size="sm">
                <Plus />
              </Icon>
            }
          >
            New {entity}
          </LinkButton>
        </PageTitleActions>
      )}

      {list.length === 0 && !isFiltered ? (
        // First run: no data at all (rule/empty-state-structure).
        <EmptyState
          title={`No ${entities}`}
          description={`${config.label} will appear here.`}
          action={
            isAdmin ? (
              <LinkButton
                variant="secondary"
                href={newHref}
                leftIcon={
                  <Icon size="sm">
                    <Plus />
                  </Icon>
                }
              >
                New {entity}
              </LinkButton>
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
                <LinkButton variant="secondary" href={`/inventory/${itemType}`}>
                  Clear all filters
                </LinkButton>
              }
            />
          ) : (
            <div>
              <ItemBulkTable
                items={list}
                categories={cats}
                locations={locs}
                isAdmin={isAdmin}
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
  );
}
