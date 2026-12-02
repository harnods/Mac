"use client";

import { FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { ColumnsMenu } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { getItemColumns, type ItemColumnFlags } from "@/lib/item-columns";
import type { Category } from "@/lib/supabase/types";
import type { ItemTypeSlug } from "@/lib/item-types";

/**
 * Filter bar for the item lists (docs/patterns/ErpFilterBar.md): the Category
 * quick filter on the left; column settings and search on the right. State
 * lives in the URL (?q=, ?cat=) so the server page filters.
 */
export function ItemsFilter({
  categories,
  label = "items",
  itemTypeSlug,
  columnFlags,
  showStatus = false,
}: {
  categories: Pick<Category, "id" | "name">[];
  label?: string;
  itemTypeSlug: ItemTypeSlug;
  columnFlags: ItemColumnFlags;
  /** Products: Active / Draft / Archived (archived are hidden until chosen). */
  showStatus?: boolean;
}) {
  const columns = getItemColumns(columnFlags);
  const { isVisible, toggle } = useColumnVisibility(`items-${itemTypeSlug}`, columns);

  return (
    <FilterBar
      left={
        categories.length > 0 || showStatus ? (
          <>
            {categories.length > 0 && (
              <UrlFilterSelect
                param="cat"
                placeholder="Category"
                options={categories.map((c) => ({ value: c.id, label: c.name }))}
              />
            )}
            {showStatus && (
              <UrlFilterSelect
                param="status"
                placeholder="Status"
                options={[
                  { value: "active", label: "Active" },
                  { value: "draft", label: "Draft" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            )}
          </>
        ) : null
      }
      right={
        <>
          <ColumnsMenu columns={columns} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label={`Search ${label}`} />
        </>
      }
    />
  );
}
