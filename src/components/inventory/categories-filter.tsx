"use client";

import { ColumnsMenu, FilterBar, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { CATEGORY_COLUMNS } from "@/components/inventory/category-manager";

/** Categories list filter bar: column settings, then search (?q=). */
export function CategoriesFilter() {
  const { isVisible, toggle } = useColumnVisibility("categories", CATEGORY_COLUMNS);
  return (
    <FilterBar
      right={
        <>
          <ColumnsMenu columns={CATEGORY_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search categories" />
        </>
      }
    />
  );
}
