import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { NoViewState } from "@/components/shared/no-view-state";
import { Button, EmptyState, Page } from "@/pixel";
import { CategoryManager } from "@/components/inventory/category-manager";
import { AddCategoryButton } from "@/components/inventory/add-category-button";
import { CategoriesFilter } from "@/components/inventory/categories-filter";
import { CATEGORY_TYPE_CONFIG, type CategoryTypeSlug } from "@/lib/item-types";
import type { CategoryWithUpdater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function SettingsCategoryTypePage({
  params,
  searchParams,
}: {
  params: Promise<{ catType: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { catType } = await params;
  const { q = "" } = await searchParams;

  const config = CATEGORY_TYPE_CONFIG[catType as CategoryTypeSlug];
  if (!config) notFound();

  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "categories");
  if (!perms.open) {
    return (
      <Page title={config.label}>
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const isAdmin = perms.create;
  // Add without View: no list, just the way to add.
  if (!perms.view) {
    return (
      <Page title={config.label} actions={isAdmin ? <AddCategoryButton catType={config.dbType} /> : undefined}>
        <NoViewState />
      </Page>
    );
  }
  const supabase = await createClient();

  let query = supabase
    .from("categories")
    .select("*, updater:profiles!updated_by(full_name,email)")
    .eq("type", config.dbType)
    .order("name");

  if (q.trim()) query = query.ilike("name", `%${q.trim()}%`);

  const [{ data }, { data: itemCategoryRows }] = await Promise.all([
    query,
    supabase
      .from("items")
      .select("category_id")
      .eq("type", config.dbType)
      .is("deleted_at", null),
  ]);

  const itemCounts: Record<string, number> = {};
  for (const row of itemCategoryRows ?? []) {
    if (row.category_id) itemCounts[row.category_id] = (itemCounts[row.category_id] ?? 0) + 1;
  }

  const categories = (data ?? []) as CategoryWithUpdater[];
  const isFiltered = !!q.trim();

  return (
    <Page title={config.label} actions={isAdmin ? <AddCategoryButton catType={config.dbType} /> : undefined}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {categories.length === 0 && !isFiltered ? (
          <EmptyState
            title="No categories"
            description="Categories will appear here."
            action={isAdmin ? <AddCategoryButton catType={config.dbType} variant="secondary" /> : undefined}
          />
        ) : (
          <>
            <Suspense fallback={null}>
              <CategoriesFilter />
            </Suspense>
            {categories.length === 0 ? (
              <EmptyState
                inline
                title="No results found"
                description="Try another search."
                action={
                  <Button variant="secondary" href={`/settings/categories/${catType}`}>
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <CategoryManager categories={categories} canEdit={perms.edit} canDelete={perms.delete} itemCounts={itemCounts} />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
