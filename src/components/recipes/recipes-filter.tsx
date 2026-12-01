"use client";

import { ColumnsMenu, FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { RECIPE_COLUMNS } from "@/components/recipes/recipe-bulk-table";

/**
 * Filter bar for the recipe list (docs/patterns/ErpFilterBar.md): Type and
 * Category quick filters on the left; column settings and search on the right.
 * State lives in the URL (?type=, ?category=, ?q=) so the server page filters.
 */
export function RecipesFilter({ categories = ["bar", "kitchen"] }: { categories?: ("bar" | "kitchen")[] }) {
  const { isVisible, toggle } = useColumnVisibility("recipes", RECIPE_COLUMNS);

  return (
    <FilterBar
      left={
        <>
          <UrlFilterSelect
            param="type"
            placeholder="Type"
            isSearchable={false}
            options={[
              { value: "wip", label: "For prep item" },
              { value: "product", label: "Product" },
            ]}
          />
          {categories.length > 1 && (
            <UrlFilterSelect
              param="category"
              placeholder="Category"
              isSearchable={false}
              options={[
                ...(categories.includes("bar") ? [{ value: "bar", label: "Bar" }] : []),
                ...(categories.includes("kitchen") ? [{ value: "kitchen", label: "Kitchen" }] : []),
              ]}
            />
          )}
        </>
      }
      right={
        <>
          <ColumnsMenu columns={RECIPE_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search recipes" />
        </>
      }
    />
  );
}
