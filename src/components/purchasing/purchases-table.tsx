"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { PurchaseRow } from "@/components/purchasing/purchase-row";
import type { Updater } from "@/lib/supabase/types";
import type { PurchaseOrderStatus } from "@/lib/purchase-requests";

type PurchaseRecord = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  note: string | null;
  transaction_date: string;
  created_at: string;
  updated_by: string | null;
  updater: Updater | null;
  status: PurchaseOrderStatus;
  supplier: { name: string } | null;
  purchase_purchase_requests: { purchase_request_id: string; request: { number: number } | null }[];
  purchase_items: { id: string }[];
};

export const PURCHASE_COLUMNS: ColumnDef[] = [
  { key: "supplier", label: "Supplier" },
  { key: "fromRequest", label: "From request" },
  { key: "items", label: "Items" },
  { key: "transactionDate", label: "Order date" },
  { key: "recorded", label: "Recorded", defaultHidden: true },
  { key: "note", label: "Note" },
  { key: "status", label: "Status" },
];

export function PurchasesTable({ list }: { list: PurchaseRecord[] }) {
  const { isVisible } = useColumnVisibility("purchases", PURCHASE_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="number" type="number">Number</UrlSortHead></TableHeaderCell>
          {isVisible("supplier") && <TableHeaderCell>Supplier</TableHeaderCell>}
          {isVisible("fromRequest") && <TableHeaderCell>From request</TableHeaderCell>}
          {isVisible("items") && <TableHeaderCell align="right">Items</TableHeaderCell>}
          {isVisible("transactionDate") && <TableHeaderCell><UrlSortHead colKey="transaction_date" type="date">Order date</UrlSortHead></TableHeaderCell>}
          {isVisible("recorded") && <TableHeaderCell><UrlSortHead colKey="created_at" type="date">Recorded</UrlSortHead></TableHeaderCell>}
          {isVisible("note") && <TableHeaderCell><UrlSortHead colKey="note" type="text">Note</UrlSortHead></TableHeaderCell>}
          {isVisible("status") && <TableHeaderCell><UrlSortHead colKey="status" type="text">Status</UrlSortHead></TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((p) => (
          <PurchaseRow
            key={p.id}
            {...p}
            showSupplier={isVisible("supplier")}
            showStatus={isVisible("status")}
            showFromRequest={isVisible("fromRequest")}
            showItems={isVisible("items")}
            showTransactionDate={isVisible("transactionDate")}
            showRecorded={isVisible("recorded")}
            showNote={isVisible("note")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
