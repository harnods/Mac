"use client";

import { ColumnsMenu, FilterBar, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { getMasterDataColumns, masterDataTableId } from "@/components/employees/master-data-manager";

/**
 * Filter bar for a master-data list (ErpFilterBar.md): column settings and
 * the search field on the right; the search lives in the URL (?q=) so the
 * server page filters.
 */
export function MasterDataFilter({
  label,
  title,
  showSortOrder = false,
}: {
  /** Accessible name of the search field, e.g. "Search departments". */
  label: string;
  title: string;
  showSortOrder?: boolean;
}) {
  const columns = getMasterDataColumns(showSortOrder);
  const { isVisible, toggle } = useColumnVisibility(masterDataTableId(title), columns);

  return (
    <FilterBar
      right={
        <>
          <ColumnsMenu columns={columns} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label={label} />
        </>
      }
    />
  );
}
