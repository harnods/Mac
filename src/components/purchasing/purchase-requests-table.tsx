"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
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
  { key: "items", label: "Items" },
  { key: "requestDate", label: "Request date" },
  { key: "requestor", label: "Requestor" },
  { key: "note", label: "Note" },
  { key: "status", label: "Status" },
];

/**
 * The purchase request list as a Pixel Table. A row opens the request's
 * detail page, where approvers set qty and supplier and approve or reject
 * each item.
 */
export function PurchaseRequestsTable({
  list,
  isAdmin,
  currentProfileId,
}: {
  list: RequestRow[];
  isAdmin: boolean;
  currentProfileId?: string;
}) {
  const { isVisible } = useColumnVisibility("purchase-requests", PURCHASE_REQUEST_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell><UrlSortHead colKey="number" type="number">Number</UrlSortHead></TableHeaderCell>
          {isVisible("items") && <TableHeaderCell align="right">Items</TableHeaderCell>}
          {isVisible("requestDate") && <TableHeaderCell><UrlSortHead colKey="created_at" type="date">Request date</UrlSortHead></TableHeaderCell>}
          {isVisible("requestor") && <TableHeaderCell>Requestor</TableHeaderCell>}
          {isVisible("note") && <TableHeaderCell><UrlSortHead colKey="note" type="text">Note</UrlSortHead></TableHeaderCell>}
          {isVisible("status") && <TableHeaderCell><UrlSortHead colKey="status" type="text">Status</UrlSortHead></TableHeaderCell>}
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
            isOwn={r.created_by === currentProfileId}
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
