"use client";

import { ColumnsMenu, FilterBar, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { PURCHASE_REQUEST_COLUMNS } from "@/components/purchasing/purchase-requests-table";

/**
 * Filter bar for purchase requests (docs/patterns/ErpFilterBar.md): the Status
 * quick filter on the left; column settings and search on the right. State
 * lives in the URL (?status=, ?q=) so the server page filters.
 */
export function PurchaseRequestsFilter() {
  const { isVisible, toggle } = useColumnVisibility("purchase-requests", PURCHASE_REQUEST_COLUMNS);

  return (
    <FilterBar
      left={
        <UrlFilterSelect
          param="status"
          placeholder="Status"
          isSearchable={false}
          options={[
            { value: "draft", label: "Draft" },
            { value: "pending", label: "Pending" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
      }
      right={
        <>
          <ColumnsMenu columns={PURCHASE_REQUEST_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search purchase requests" />
        </>
      }
    />
  );
}
