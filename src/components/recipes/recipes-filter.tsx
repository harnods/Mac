"use client";
import type { Station } from "@/lib/stations";

import { ColumnsMenu, FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { RECIPE_COLUMNS } from "@/components/recipes/recipe-bulk-table";

/**
 * Filter bar for the recipe list (docs/patterns/ErpFilterBar.md): Type and
 * Station quick filters on the left; column settings and search on the right.
 * State lives in the URL (?type=, ?category=, ?q=) so the server page filters.
 */
export function RecipesFilter({ stations }: { stations: Station[] }) {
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
          {stations.length > 1 && (
            <UrlFilterSelect
              param="category"
              placeholder="Station"
              options={stations.map((s) => ({ value: s.code, label: s.name }))}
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
