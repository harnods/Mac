"use client";

import { ColumnsMenu, FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { PURCHASE_COLUMNS } from "@/components/purchasing/purchases-table";

/** Filter bar for purchase orders: the Status quick filter on the left; column settings and search (?q=) on the right. */
export function PurchasesFilter() {
  const { isVisible, toggle } = useColumnVisibility("purchases", PURCHASE_COLUMNS);

  return (
    <FilterBar
      left={
        <UrlFilterSelect
          param="status"
          placeholder="Status"
          isSearchable={false}
          options={[
            { value: "ordered", label: "Ordered" },
            { value: "received", label: "Received" },
            { value: "cancelled", label: "Cancelled" },
          ]}
        />
      }
      right={
        <>
          <ColumnsMenu columns={PURCHASE_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search purchase orders" />
        </>
      }
    />
  );
}
