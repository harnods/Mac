"use client";

import { ColumnsMenu, FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { COUNT_COLUMNS } from "@/components/stock/counts-table";

export const COUNT_STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "counting", label: "Counting" },
  { value: "completed", label: "Completed" },
];

/**
 * Filter bar for a count list (ErpFilterBar.md): the Status quick filter on
 * the left; column settings and search (by note) on the right. URL-backed
 * (?status=, ?q=) so the server page filters.
 */
export function CountListFilter({
  tableId,
  columns,
  searchLabel,
}: {
  tableId: string;
  columns: ColumnDef[];
  searchLabel: string;
}) {
  const { isVisible, toggle } = useColumnVisibility(tableId, columns);
  return (
    <FilterBar
      left={<UrlFilterSelect param="status" placeholder="Status" isSearchable={false} options={COUNT_STATUS_OPTIONS} />}
      right={
        <>
          <ColumnsMenu columns={columns} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label={searchLabel} />
        </>
      }
    />
  );
}

export function CountsFilter() {
  return <CountListFilter tableId="counts" columns={COUNT_COLUMNS} searchLabel="Search stock counts by note" />;
}
