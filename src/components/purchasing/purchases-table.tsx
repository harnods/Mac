"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { PurchaseRow } from "@/components/purchasing/purchase-row";
import type { Updater } from "@/lib/supabase/types";

type PurchaseRecord = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  note: string | null;
  transaction_date: string;
  created_at: string;
  updated_by: string | null;
  updater: Updater | null;
  purchase_purchase_requests: { purchase_request_id: string; request: { number: number } | null }[];
  purchase_items: { id: string }[];
};

export const PURCHASE_COLUMNS: ColumnDef[] = [
  { key: "fromRequest", label: "From request" },
  { key: "items", label: "Items" },
  { key: "transactionDate", label: "Transaction date" },
  { key: "recorded", label: "Recorded", defaultHidden: true },
  { key: "note", label: "Note" },
];

export function PurchasesTable({ list }: { list: PurchaseRecord[] }) {
  const { isVisible } = useColumnVisibility("purchases", PURCHASE_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Number</TableHeaderCell>
          {isVisible("fromRequest") && <TableHeaderCell>From request</TableHeaderCell>}
          {isVisible("items") && <TableHeaderCell align="right">Items</TableHeaderCell>}
          {isVisible("transactionDate") && <TableHeaderCell>Transaction date</TableHeaderCell>}
          {isVisible("recorded") && <TableHeaderCell>Recorded</TableHeaderCell>}
          {isVisible("note") && <TableHeaderCell>Note</TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((p) => (
          <PurchaseRow
            key={p.id}
            {...p}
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
