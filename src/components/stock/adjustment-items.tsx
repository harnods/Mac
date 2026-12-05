"use client";

import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, useProgressiveRows, useTableSort } from "@/pixel";
import { formatNum } from "@/lib/units";
import { ItemsCommentsSection } from "@/components/shared/items-comments-section";
import { ITEM_TYPE_LABEL, SubLine } from "@/components/stock/stock-ui";

export type AdjustmentItemLine = {
  id: string;
  qty: number;
  unit: string;
  /** This item's note (typed in the quick Stock in/out window). */
  note: string | null;
  item: { id: string; name: string; type: string } | null;
};

/** A stock adjustment's items (what moved, how much) | its comments. */
export function AdjustmentItems({
  direction,
  lines,
  comments,
  commentCount,
}: {
  direction: "in" | "out";
  lines: AdjustmentItemLine[];
  comments: ReactNode;
  commentCount: number;
}) {
  const { rows: sorted, sortHead } = useTableSort(lines, {
    item: { type: "text", value: (line) => line.item?.name ?? "Deleted item" },
    qty: { type: "number", value: (line) => Number(line.qty) },
    note: { type: "text", value: (line) => line.note },
  });
  const { visibleRows, wrap } = useProgressiveRows(sorted, { noun: "items" });
  // A Note column only when some item has one.
  const hasNotes = lines.some((line) => !!line.note);
  return (
    <ItemsCommentsSection comments={comments} commentCount={commentCount}>
      {wrap(
        // Few columns: left at their content width, the spacer takes the rest.
        <Table packed>
          <TableHead>
            <TableRow>
              {/* The item names get room (owner). */}
              <TableHeaderCell style={{ minWidth: 320 }}>{sortHead("item", "Item")}</TableHeaderCell>
              {/* The direction is known: Qty in / Qty out, no sign on the number. */}
              <TableHeaderCell align="right">{sortHead("qty", direction === "in" ? "Qty in" : "Qty out")}</TableHeaderCell>
              {/* The unit in its own column (owner). */}
              <TableHeaderCell>Unit</TableHeaderCell>
              {hasNotes && <TableHeaderCell>{sortHead("note", "Note")}</TableHeaderCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleRows.map((line) => (
              <TableRow key={line.id}>
                <TableCell>
                  {/* Plain text: the item isn't a link from here (owner). */}
                  <span style={{ display: "block" }}>{line.item?.name ?? "Deleted item"}</span>
                  {line.item && <SubLine>{ITEM_TYPE_LABEL[line.item.type] ?? line.item.type}</SubLine>}
                </TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  {formatNum(Number(line.qty))}
                </TableCell>
                <TableCell className="pxl-datatable__td--nowrap">{line.unit}</TableCell>
                {hasNotes && <TableCell>{line.note || "—"}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>,
      )}
    </ItemsCommentsSection>
  );
}
