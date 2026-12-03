"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { PurchaseRequestRow, type RequestRowItem } from "@/components/purchasing/purchase-request-row";
import type { PurchaseRequestStatus, Updater } from "@/lib/supabase/types";

type RequestRow = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  status: PurchaseRequestStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
  creator: Updater | null;
  purchase_request_items: RequestRowItem[];
};

export const PURCHASE_REQUEST_COLUMNS: ColumnDef[] = [
  { key: "status", label: "Status" },
  { key: "requestor", label: "Requestor" },
  { key: "requestDate", label: "Request date" },
  { key: "items", label: "Items" },
  { key: "note", label: "Note" },
];

/**
 * The purchase request list as a Pixel Table. Each row expands in place to
 * its items, where approvers set qty and supplier and approve or reject each
 * item (there is no separate request detail page).
 */
export function PurchaseRequestsTable({
  list,
  isAdmin,
  currentProfileId,
  suppliers,
}: {
  list: RequestRow[];
  isAdmin: boolean;
  currentProfileId?: string;
  suppliers: { id: string; name: string }[];
}) {
  const { isVisible } = useColumnVisibility("purchase-requests", PURCHASE_REQUEST_COLUMNS);

  // Columns spanned by the expanded items panel.
  const colSpan =
    2 + // expand toggle + number
    [isVisible("status"), isVisible("requestor"), isVisible("requestDate"), isVisible("items"), isVisible("note")].filter(Boolean).length +
    1; // actions

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell aria-label="Expand" />
          <TableHeaderCell>Number</TableHeaderCell>
          {isVisible("status") && <TableHeaderCell>Status</TableHeaderCell>}
          {isVisible("requestor") && <TableHeaderCell>Requestor</TableHeaderCell>}
          {isVisible("requestDate") && <TableHeaderCell>Request date</TableHeaderCell>}
          {isVisible("items") && <TableHeaderCell align="right">Items</TableHeaderCell>}
          {isVisible("note") && <TableHeaderCell>Note</TableHeaderCell>}
          <TableHeaderCell aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((r) => (
          <PurchaseRequestRow
            key={r.id}
            id={r.id}
            number={r.number}
            status={r.status}
            items={r.purchase_request_items}
            note={r.note}
            creator={r.creator}
            createdAt={r.created_at}
            isAdmin={isAdmin}
            canApprove={isAdmin}
            suppliers={suppliers}
            isOwn={r.created_by === currentProfileId}
            colSpan={colSpan}
            showStatus={isVisible("status")}
            showRequestor={isVisible("requestor")}
            showRequestDate={isVisible("requestDate")}
            showItems={isVisible("items")}
            showNote={isVisible("note")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
