"use client";

import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TextLink, useProgressiveRows } from "@/pixel";
import { Qty } from "@/components/shared/qty";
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

const ITEM_PATH: Record<string, string> = {
  ingredient: "ingredients",
  supply: "supplies",
  prep_item: "prep-items",
  product: "products",
  asset: "assets",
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
  const { visibleRows, wrap } = useProgressiveRows(lines, { noun: "items" });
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
              <TableHeaderCell style={{ minWidth: 320 }}>Item</TableHeaderCell>
              {/* The direction is known: Qty in / Qty out, no sign on the number. */}
              <TableHeaderCell align="right">{direction === "in" ? "Qty in" : "Qty out"}</TableHeaderCell>
              {hasNotes && <TableHeaderCell>Note</TableHeaderCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleRows.map((line) => (
              <TableRow key={line.id}>
                <TableCell>
                  {line.item ? (
                    <TextLink href={`/inventory/${ITEM_PATH[line.item.type] ?? "ingredients"}/${line.item.id}`}>{line.item.name}</TextLink>
                  ) : (
                    "Deleted item"
                  )}
                  {line.item && <SubLine>{ITEM_TYPE_LABEL[line.item.type] ?? line.item.type}</SubLine>}
                </TableCell>
                <TableCell align="right" className="pxl-datatable__td--nowrap">
                  <Qty value={Number(line.qty)} unit={line.unit} />
                </TableCell>
                {hasNotes && <TableCell>{line.note || "—"}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>,
      )}
    </ItemsCommentsSection>
  );
}
