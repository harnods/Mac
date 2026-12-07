"use client";

import { type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, RowActions, TableCell, TableRow, Text } from "@/pixel";
import { PO_STATUS, type PurchaseOrderStatus } from "@/lib/purchase-requests";
import { formatDate, updaterName, formatNo } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";

type Props = {
  /** The short running number shown as #10090. */
  number: number;
  id: string;
  note: string | null;
  transaction_date: string;
  created_at: string;
  updater: Updater | null;
  status: PurchaseOrderStatus;
  supplier: { name: string } | null;
  purchase_purchase_requests: { purchase_request_id: string; request: { number: number } | null }[];
  purchase_items: { id: string }[];
  showSupplier?: boolean;
  showStatus?: boolean;
  showFromRequest?: boolean;
  showItems?: boolean;
  showTransactionDate?: boolean;
  showRecorded?: boolean;
  showNote?: boolean;
};

const stop = (e: MouseEvent) => e.stopPropagation();

export function PurchaseRow({
  id,
  number,
  note,
  transaction_date,
  created_at,
  updater,
  status,
  supplier,
  purchase_purchase_requests,
  purchase_items,
  showSupplier = true,
  showStatus = true,
  showFromRequest = true,
  showItems = true,
  showTransactionDate = true,
  showRecorded = true,
  showNote = true,
}: Props) {
  const router = useRouter();
  const href = `/purchasing/purchases/${id}`;
  const numberText = formatNo(number);

  return (
    // The whole row opens the purchase; links and the menu stop the click.
    <TableRow interactive onClick={() => router.push(href)}>
      <TableCell className="pxl-datatable__td--nowrap">
        <Button variant="textLink" href={href} onClick={stop}>
          {numberText}
        </Button>
      </TableCell>
      {showSupplier && <TableCell>{supplier?.name ?? "—"}</TableCell>}
      {showFromRequest && (
        <TableCell>
          {purchase_purchase_requests.length > 0 ? (
            <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "var(--mp-spacing-2)" }}>
              {purchase_purchase_requests.map(({ purchase_request_id, request }) => (
                <Button
                  key={purchase_request_id}
                  variant="textLink"
                  href={`/purchasing/requests/${purchase_request_id}`}
                  onClick={stop}
                >
                  {formatNo(request?.number)}
                </Button>
              ))}
            </span>
          ) : (
            "—"
          )}
        </TableCell>
      )}
      {showItems && <TableCell align="right">{purchase_items.length}</TableCell>}
      {showTransactionDate && <TableCell className="pxl-datatable__td--nowrap">{formatDate(transaction_date)}</TableCell>}
      {showRecorded && (
        <TableCell className="pxl-datatable__td--nowrap">
          <Text as="span">{formatDate(created_at)}</Text>
          <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
            {updaterName(updater)}
          </Text>
        </TableCell>
      )}
      {showNote && <TableCell>{note ?? "—"}</TableCell>}
      {showStatus && (
        <TableCell>
          <Badge color={PO_STATUS[status].color}>{PO_STATUS[status].label}</Badge>
        </TableCell>
      )}
      <TableCell align="right" onClick={stop}>
        <RowActions label={`Actions for ${numberText}`} groups={[[{ label: "View details", href }]]} />
      </TableCell>
    </TableRow>
  );
}
