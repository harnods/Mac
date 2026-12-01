"use client";

import { ColumnsMenu, FilterBar, UrlSearchInput } from "@/pixel";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { SALES_COLUMNS } from "@/components/sales/sales-table";

/** Filter bar for sales entries: column settings and search by notes (?q=). */
export function SalesFilter() {
  const { isVisible, toggle } = useColumnVisibility("sales", SALES_COLUMNS);

  return (
    <FilterBar
      right={
        <>
          <ColumnsMenu columns={SALES_COLUMNS} isVisible={isVisible} toggle={toggle} />
          <UrlSearchInput label="Search sales entries by notes" />
        </>
      }
    />
  );
}
