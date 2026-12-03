"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow } from "@/pixel";
import { useColumnVisibility, type ColumnDef } from "@/hooks/use-column-visibility";
import { AdjustmentTableRow, type AdjustmentRecord } from "@/components/stock/adjustments-table-row";

export const ADJUSTMENT_COLUMNS: ColumnDef[] = [
  { key: "number", label: "Number" },
  { key: "direction", label: "Direction" },
  { key: "reason", label: "Reason" },
  { key: "recordedBy", label: "Created" },
];

/** The stock adjustments list: one row per adjustment (everything saved together). */
export function AdjustmentsTable({ list }: { list: AdjustmentRecord[] }) {
  const { isVisible } = useColumnVisibility("adjustments", ADJUSTMENT_COLUMNS);

  return (
    <Table>
      <TableHead>
        <TableRow>
          {isVisible("number") && <TableHeaderCell>Number</TableHeaderCell>}
          <TableHeaderCell>Adjustment date</TableHeaderCell>
          <TableHeaderCell>Items</TableHeaderCell>
          {isVisible("direction") && <TableHeaderCell>Direction</TableHeaderCell>}
          {isVisible("reason") && <TableHeaderCell>Reason</TableHeaderCell>}
          {isVisible("recordedBy") && <TableHeaderCell>Created</TableHeaderCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {list.map((adj) => (
          <AdjustmentTableRow
            key={adj.id}
            adjustment={adj}
            showNumber={isVisible("number")}
            showDirection={isVisible("direction")}
            showReason={isVisible("reason")}
            showRecordedBy={isVisible("recordedBy")}
          />
        ))}
      </TableBody>
    </Table>
  );
}
