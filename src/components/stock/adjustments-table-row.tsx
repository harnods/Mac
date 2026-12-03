"use client";

import { Badge, TableCell, TableRow, TextLink, badgeColor } from "@/pixel";
import { SubLine } from "@/components/stock/stock-ui";
import { formatDate, formatId, updaterName } from "@/lib/format";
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
      <TableCell className="pxl-datatable__td--nowrap">{formatDate(adj.adjustment_date)}</TableCell>
      {showNumber && (
        <TableCell className="pxl-datatable__td--nowrap">
          {/* Opens the adjustment (its items and comments). */}
          <TextLink href={`/stock/adjustments/${adj.id}`}>{formatId(adj.id)}</TextLink>
        </TableCell>
      )}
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
          <Badge color={badgeColor(adj.direction === "in" ? "stock_in" : "stock_out")}>
            {adj.direction === "in" ? "In" : "Out"}
          </Badge>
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
