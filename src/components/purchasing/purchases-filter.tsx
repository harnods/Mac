"use client";

import { ColumnsMenu, FilterBar, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { PURCHASE_COLUMNS } from "@/components/purchasing/purchases-table";

/** Filter bar for purchases: column settings and search (?q=) on the right. */
export function PurchasesFilter() {
  const { isVisible, toggle } = useColumnVisibility("purchases", PURCHASE_COLUMNS);

  return (
    <FilterBar
      right={
        <>
          <ColumnsMenu columns={PURCHASE_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search purchases" />
        </>
      }
    />
  );
}
