"use client";

import { ColumnsMenu, FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { ADJUSTMENT_COLUMNS } from "@/components/stock/adjustments-table";

/**
 * Filter bar for stock adjustments (ErpFilterBar.md): the Direction quick
 * filter on the left; column settings and search on the right. State lives in
 * the URL (?direction=, ?q=) so the server page filters.
 */
export function AdjustmentsFilter() {
  const { isVisible, toggle } = useColumnVisibility("adjustments", ADJUSTMENT_COLUMNS);

  return (
    <FilterBar
      left={
        <UrlFilterSelect
          param="direction"
          placeholder="Direction"
          isSearchable={false}
          options={[
            { value: "in", label: "Stock in" },
            { value: "out", label: "Stock out" },
          ]}
        />
      }
      right={
        <>
          <ColumnsMenu columns={ADJUSTMENT_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search stock adjustments by item or reason" />
        </>
      }
    />
  );
}
