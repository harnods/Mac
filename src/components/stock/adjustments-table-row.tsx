"use client";

import { TableCell, TableRow, TextLink } from "@/pixel";
import { SubLine } from "@/components/stock/stock-ui";
import { formatDate, formatNo, updaterName } from "@/lib/format";
import { formatNum } from "@/lib/units";

import type { AdjustmentRecord } from "@/lib/stock-adjustments";

export type { AdjustmentLine, AdjustmentRecord } from "@/lib/stock-adjustments";

export function AdjustmentTableRow({
  adjustment: adj,
  showNumber = true,
  showDirection = true,
  showReason = true,
  showRecordedBy = true,
}: {
  adjustment: AdjustmentRecord;
  showNumber?: boolean;
  showDirection?: boolean;
  showReason?: boolean;
  showRecordedBy?: boolean;
}) {
  const [first, ...rest] = adj.itemNames;
  return (
    <TableRow>
      {showNumber && (
        <TableCell className="pxl-datatable__td--nowrap">
          {/* Opens the adjustment (its items and comments). */}
          <TextLink href={`/stock/adjustments/${adj.id}`}>{formatNo(adj.number)}</TextLink>
        </TableCell>
      )}
      <TableCell className="pxl-datatable__td--nowrap">{formatDate(adj.adjustment_date)}</TableCell>
      <TableCell>
        {/* One item: its name. More: the count, with the first names under it. */}
        {rest.length === 0 ? (
          first
        ) : (
          <>
            <span style={{ display: "block" }}>{`${formatNum(adj.itemNames.length)} items`}</span>
            <span className="pxl-datatable__sub">
              {rest.length > 2 ? `${adj.itemNames.slice(0, 3).join(", ")} and ${formatNum(adj.itemNames.length - 3)} more` : adj.itemNames.join(", ")}
            </span>
          </>
        )}
      </TableCell>
      {showDirection && (
        <TableCell>
          {/* Plain text: direction needs no badge (owner). */}
          {adj.direction === "in" ? "Stock in" : "Stock out"}
        </TableCell>
      )}
      {showReason && (
        // Just the reason; the note is on the detail page (owner).
        <TableCell>{adj.reason ?? "—"}</TableCell>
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
