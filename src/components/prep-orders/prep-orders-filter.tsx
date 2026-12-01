"use client";

import { ColumnsMenu, FilterBar, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { PREP_ORDER_COLUMNS } from "@/components/prep-orders/prep-orders-table";

/**
 * Filter bar for prep orders (ErpFilterBar.md): no quick filter; column
 * settings and search by product on the right, URL-backed (?q=).
 */
export function PrepOrdersFilter() {
  const { isVisible, toggle } = useColumnVisibility("prep-orders", PREP_ORDER_COLUMNS);

  return (
    <FilterBar
      right={
        <>
          <ColumnsMenu columns={PREP_ORDER_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search prep orders by product" />
        </>
      }
    />
  );
}
