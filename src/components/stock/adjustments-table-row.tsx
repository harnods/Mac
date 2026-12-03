"use client";

import { Badge, TableCell, TableRow, TextLink, badgeColor } from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { SubLine } from "@/components/stock/stock-ui";
import { formatDate, formatId, updaterName } from "@/lib/format";
import type { Updater } from "@/lib/supabase/types";

export type AdjustmentRecord = {
  id: string;
  direction: "in" | "out";
  qty: number;
  unit: string;
  reason: string | null;
  note: string | null;
  adjustment_date: string;
  created_at: string;
  item: { name: string } | null;
  creator: Updater | null;
};

export function AdjustmentTableRow({
  adjustment: adj,
  showNumber = true,
  showDirection = true,
  showQty = true,
  showReason = true,
  showRecordedBy = true,
}: {
  adjustment: AdjustmentRecord;
  showNumber?: boolean;
  showDirection?: boolean;
  showQty?: boolean;
  showReason?: boolean;
  showRecordedBy?: boolean;
}) {
  return (
    <TableRow>
      <TableCell className="pxl-datatable__td--nowrap">{formatDate(adj.adjustment_date)}</TableCell>
      {showNumber && (
        <TableCell className="pxl-datatable__td--nowrap">
          {/* Opens the adjustment (its details and comments). */}
          <TextLink href={`/stock/adjustments/${adj.id}`}>{formatId(adj.id)}</TextLink>
        </TableCell>
      )}
      <TableCell>{adj.item?.name ?? "—"}</TableCell>
      {showDirection && (
        <TableCell>
          <Badge color={badgeColor(adj.direction === "in" ? "stock_in" : "stock_out")}>
            {adj.direction === "in" ? "In" : "Out"}
          </Badge>
        </TableCell>
      )}
      {showQty && (
        <TableCell align="right" className="pxl-datatable__td--nowrap">
          <Qty value={adj.qty} unit={adj.unit} />
        </TableCell>
      )}
      {showReason && (
        <TableCell>
          {/* The picked reason; the note (free text) under it. */}
          <span style={{ display: "block" }}>{adj.reason ?? "—"}</span>
          {adj.note && <span className="pxl-datatable__sub">{adj.note}</span>}
        </TableCell>
      )}
      {showRecordedBy && (
        <TableCell>
          <span style={{ display: "block" }}>{updaterName(adj.creator)}</span>
          <SubLine>{formatDate(adj.created_at)}</SubLine>
        </TableCell>
      )}
    </TableRow>
  );
}
