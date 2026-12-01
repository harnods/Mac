"use client";

import { type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, RowActions, TableCell, TableRow, Text } from "@/pixel";
import { formatDate, updaterName, formatId } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";

type Props = {
  id: string;
  note: string | null;
  transaction_date: string;
  created_at: string;
  updater: Updater | null;
  purchase_purchase_requests: { purchase_request_id: string }[];
  purchase_items: { id: string }[];
  showFromRequest?: boolean;
  showItems?: boolean;
  showTransactionDate?: boolean;
  showRecorded?: boolean;
  showNote?: boolean;
};

const stop = (e: MouseEvent) => e.stopPropagation();

export function PurchaseRow({
  id,
  note,
  transaction_date,
  created_at,
  updater,
  purchase_purchase_requests,
  purchase_items,
  showFromRequest = true,
  showItems = true,
  showTransactionDate = true,
  showRecorded = true,
  showNote = true,
}: Props) {
  const router = useRouter();
  const href = `/purchasing/purchases/${id}`;
  const number = formatId(id);

  return (
    // The whole row opens the purchase; links and the menu stop the click.
    <TableRow interactive onClick={() => router.push(href)}>
      <TableCell className="pxl-datatable__td--nowrap">
        <Button variant="textLink" href={href} onClick={stop}>
          {number}
        </Button>
      </TableCell>
      {showFromRequest && (
        <TableCell>
          {purchase_purchase_requests.length > 0 ? (
            <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "var(--mp-spacing-2)" }}>
              {purchase_purchase_requests.map(({ purchase_request_id }) => (
                <Button
                  key={purchase_request_id}
                  variant="textLink"
                  href={`/purchasing/requests/${purchase_request_id}`}
                  onClick={stop}
                >
                  {formatId(purchase_request_id)}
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
      <TableCell align="right" onClick={stop}>
        <RowActions label={`Actions for ${number}`} groups={[[{ label: "View details", href }]]} />
      </TableCell>
    </TableRow>
  );
}
