"use client";

import { useState } from "react";
import {
  Badge,
  EmptyState,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  badgeColor,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { formatNum, formatQtyAuto } from "@/lib/units";

type PurchaseItem = {
  id: string;
  qty_requested: number | null;
  requested_unit: string | null;
  qty_ordered: number | null;
  /** What came in; null until the order is received. */
  qty_purchased: number | null;
  unit: string;
  cost_per_unit: number | null;
  cost_total: number | null;
  row_note: string | null;
  item: { id: string; name: string; unit: string; deleted_at: string | null } | null;
};

/**
 * A purchase order's line items (details-page-format.md § A.5): a right-aligned
 * search above a read-only Pixel Table: requested (from the request), ordered
 * and received qty. The cost column is Super-admin only.
 */
export function PurchaseItemsList({ items, showCost = true }: { items: PurchaseItem[]; showCost?: boolean }) {
  const [q, setQ] = useState("");
  const filtered = items.filter((pi) => (pi.item?.name ?? "").toLowerCase().includes(q.toLowerCase()));
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    item: { type: "text", value: (pi) => pi.item?.name },
    requested: { type: "number", value: (pi) => pi.qty_requested },
    ordered: { type: "number", value: (pi) => pi.qty_ordered },
    purchased: { type: "number", value: (pi) => pi.qty_purchased },
    // The line's total: stored, or per unit x qty.
    cost: { type: "number", value: (pi) => pi.cost_total ?? (pi.cost_per_unit != null ? pi.cost_per_unit * Number(pi.qty_purchased ?? 0) : null) },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <Input
          variant="search"
          aria-label="Search items"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ("")}
          style={{ minWidth: "var(--mp-spacing-64)" }}
        />
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          inline
          title="No results found"
          description="Try another search."
        />
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
                <TableHeaderCell>{sortHead("item", "Item")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("requested", "Requested")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("ordered", "Ordered")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("purchased", "Received")}</TableHeaderCell>
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
                {showCost && <TableHeaderCell align="right">{sortHead("cost", "Cost")}</TableHeaderCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((pi) => {
                const received = Number(pi.qty_purchased ?? 0);
                const perUnit =
                  pi.cost_per_unit != null
                    ? pi.cost_per_unit
                    : pi.cost_total != null && received > 0
                      ? pi.cost_total / received
                      : null;
                const costDisplay =
                  pi.cost_total != null
                    ? `Rp${formatNum(pi.cost_total)} / ${formatQtyAuto(received, pi.unit)}`
                    : pi.cost_per_unit != null
                      ? `Rp${formatNum(pi.cost_per_unit)}/${pi.unit}`
                      : null;
                return (
                  <TableRow key={pi.id}>
                    <TableCell align="right" className="pxl-datatable__index">{sorted.indexOf(pi) + 1}</TableCell>
                    <TableCell>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                        {pi.item?.name ?? "—"}
                        {pi.item?.deleted_at && <Badge color={badgeColor("deleted")}>Deleted</Badge>}
                      </span>
                      {pi.row_note && (
                        <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                          Note: {pi.row_note}
                        </Text>
                      )}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {/* Same unit as purchased: number only (the Unit column covers it). */}
                      {pi.qty_requested == null ? (
                        "—"
                      ) : (
                        <Qty
                          value={pi.qty_requested}
                          unit={pi.requested_unit ?? pi.unit}
                          bare={(pi.requested_unit ?? pi.unit) === pi.unit}
                        />
                      )}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {pi.qty_ordered == null ? "—" : <Qty value={pi.qty_ordered} unit={pi.unit} bare />}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {pi.qty_purchased == null ? "—" : <Qty value={pi.qty_purchased} unit={pi.unit} bare />}
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{pi.unit}</TableCell>
                    {showCost && (
                      <TableCell align="right" className="pxl-datatable__td--nowrap">
                        <Text as="span">{costDisplay ?? "—"}</Text>
                        {pi.cost_total != null && perUnit != null && (
                          <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                            Rp{formatNum(perUnit)}/{pi.unit}
                          </Text>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
      <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
        Showing {filtered.length} of {items.length} items
      </Text>
    </div>
  );
}
