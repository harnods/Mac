"use client";

import { Table, TableBody, TableHead, TableHeaderCell, TableRow, UrlSortHead } from "@/pixel";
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
          {isVisible("number") && <TableHeaderCell><UrlSortHead colKey="number" type="number">Number</UrlSortHead></TableHeaderCell>}
          <TableHeaderCell><UrlSortHead colKey="adjustment_date" type="date">Adjustment date</UrlSortHead></TableHeaderCell>
          <TableHeaderCell><UrlSortHead colKey="items" type="number">Items</UrlSortHead></TableHeaderCell>
          {isVisible("direction") && <TableHeaderCell><UrlSortHead colKey="direction" type="text">Direction</UrlSortHead></TableHeaderCell>}
          {isVisible("reason") && <TableHeaderCell><UrlSortHead colKey="reason" type="text">Reason</UrlSortHead></TableHeaderCell>}
          {isVisible("recordedBy") && <TableHeaderCell><UrlSortHead colKey="created_at" type="date">Created</UrlSortHead></TableHeaderCell>}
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
