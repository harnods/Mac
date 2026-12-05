import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms, allowedRecipeStations } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page, UrlPagination, parsePageSize, parseSort } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { RecipeBulkTable } from "@/components/recipes/recipe-bulk-table";
import { RecipesFilter } from "@/components/recipes/recipes-filter";
import type { Updater } from "@/lib/supabase/types";
import { getStations } from "@/lib/stations-server";

export const dynamic = "force-dynamic";

type RecipeRow = {
  id: string;
  name: string;
  recipe_type: string | null;
  station: string | null;
  updated_at: string;
  updater: Updater | null;
  recipe_items: { id: string }[];
  product: { name: string; type: string } | null;
};

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; category?: string; page?: string; size?: string; sort?: string; dir?: string }>;
}) {
  const sp = await searchParams;
  const { q = "", type, category, page: rawPageStr, size: rawSizeStr } = sp;
  const sort = parseSort(sp, ["name", "recipe_type", "station", "updated_at"] as const, { key: "name", dir: "asc" });
  const rawPage = Number(rawPageStr ?? 1);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const PAGE_SIZE = parsePageSize(rawSizeStr);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "recipes");
  if (!perms.open) {
    return (
      <Page title="Recipes">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  const newButton = isAdmin ? (
    <Button href="/recipes/new" leftIcon={<Plus size={20} aria-hidden="true" />}>
      New recipe
    </Button>
  ) : undefined;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title="Recipes" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  const filterByType = type === "wip" || type === "product";
  const itemType = type === "wip" ? "prep_item" : "product";
  // Use !inner when filtering by type so PostgREST can push the filter to the join
  const productJoin = filterByType
    ? "product:items!product_id!inner(name,type)"
    : "product:items!product_id(name,type)";

  let query = supabase
    .from("recipes")
    .select(`id, name, recipe_type, station, updated_at, updater:profiles!updated_by(full_name,email), recipe_items(id), ${productJoin}`, { count: "exact" })
    .order(sort.key, { ascending: sort.ascending, nullsFirst: false })
    .order("name")
    .order("id")
    .range(from, to);

  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  if (filterByType) query = query.eq("items.type", itemType);
  if (category) query = query.eq("station", category);

  // Restrict to the stations this role may access (uncategorized always visible).
  const allowedStations = allowedRecipeStations(profile);
  const visibleStations = (await getStations()).filter((st) => !allowedStations || allowedStations.includes(st.code));
  if (allowedStations) {
    query = query.or(`station.is.null,station.in.(${allowedStations.join(",")})`);
  }

  const { data, count } = await query;
  const list = (data ?? []) as unknown as RecipeRow[];
  const isFiltered = !!q.trim() || !!type || !!category;

  return (
    <Page
      title="Recipes"
      actions={newButton}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {list.length === 0 && !isFiltered ? (
          // First run: no data at all (rule/empty-state-structure).
          <EmptyState
            title="No recipes"
            description="Recipes will appear here."
            action={
              isAdmin ? (
                <Button variant="secondary" href="/recipes/new" leftIcon={<Plus size={20} aria-hidden="true" />}>
                  New recipe
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <RecipesFilter stations={visibleStations} />
            </Suspense>

            {list.length === 0 ? (
              // Filtered to nothing: different copy + a way back.
              <EmptyState
                inline
                title="No results found"
                description="Try another search or filter."
                action={
                  <Button variant="secondary" href="/recipes">
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <div>
                <RecipeBulkTable recipes={list} stations={visibleStations} canEdit={perms.edit} canDelete={perms.delete} />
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
