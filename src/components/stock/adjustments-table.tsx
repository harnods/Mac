"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { AdjustmentTableRow, type AdjustmentRecord } from "@/components/stock/adjustments-table-row";

export const ADJUSTMENT_COLUMNS: ColumnDef[] = [
  { key: "number", label: "Number" },
  { key: "direction", label: "Direction" },
  { key: "qty", label: "Qty" },
  { key: "reason", label: "Reason" },
  { key: "recordedBy", label: "Recorded by" },
];

/** The stock adjustments list as a Pixel Table (static rows: there is no detail page). */
export function AdjustmentsTable({ list }: { list: AdjustmentRecord[] }) {
  const { isVisible } = useColumnVisibility("adjustments", ADJUSTMENT_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Date</TableHeaderCell>
          {isVisible("number") && <TableHeaderCell>Number</TableHeaderCell>}
          <TableHeaderCell>Item</TableHeaderCell>
          {isVisible("direction") && <TableHeaderCell>Direction</TableHeaderCell>}
          {isVisible("qty") && <TableHeaderCell align="right">Qty</TableHeaderCell>}
          {isVisible("reason") && <TableHeaderCell>Reason</TableHeaderCell>}
          {isVisible("recordedBy") && <TableHeaderCell>Recorded by</TableHeaderCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((adj) => (
          <AdjustmentTableRow
            key={adj.id}
            adjustment={adj}
            showNumber={isVisible("number")}
            showDirection={isVisible("direction")}
            showQty={isVisible("qty")}
            showReason={isVisible("reason")}
            showRecordedBy={isVisible("recordedBy")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
