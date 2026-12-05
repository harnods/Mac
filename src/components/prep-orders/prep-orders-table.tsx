"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { PrepOrderTableRow } from "@/components/prep-orders/prep-orders-table-row";
import type { Updater } from "@/lib/supabase/types";

export type PrepOrderListItem = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  status: string;
  target_qty: number;
  qty_to_prep: number | null;
  unit: string | null;
  planned_date: string;
  product: { id: string; name: string } | null;
  creator: Updater | null;
};

export const PREP_ORDER_COLUMNS: ColumnDef[] = [
  { key: "product", label: "Product" },
  { key: "status", label: "Status" },
  { key: "qty", label: "Qty" },
  { key: "date", label: "Date" },
  { key: "createdBy", label: "Created by" },
];

/** The prep orders list as a Pixel Table; each row opens its prep order. */
export function PrepOrdersTable({ list }: { list: PrepOrderListItem[] }) {
  const { isVisible } = useColumnVisibility("prep-orders", PREP_ORDER_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="number" type="number">Number</UrlSortHead></TableHeaderCell>
          {isVisible("product") && <TableHeaderCell>Product</TableHeaderCell>}
          {isVisible("status") && <TableHeaderCell><UrlSortHead colKey="status" type="text">Status</UrlSortHead></TableHeaderCell>}
          {isVisible("qty") && <TableHeaderCell align="right"><UrlSortHead colKey="qty_to_prep" type="number">Qty</UrlSortHead></TableHeaderCell>}
          {isVisible("qty") && <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>}
          {isVisible("date") && <TableHeaderCell><UrlSortHead colKey="planned_date" type="date">Date</UrlSortHead></TableHeaderCell>}
          {isVisible("createdBy") && <TableHeaderCell>Created by</TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((order) => (
          <PrepOrderTableRow
            key={order.id}
            order={order}
            showProduct={isVisible("product")}
            showStatus={isVisible("status")}
            showQty={isVisible("qty")}
            showDate={isVisible("date")}
            showCreatedBy={isVisible("createdBy")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
