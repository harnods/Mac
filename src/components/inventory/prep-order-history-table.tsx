"use client";

import { useState } from "react";
import { Button, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, useLocalPagedRows, useTableSort } from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { formatDate, formatNo } from "@/lib/format";
import { VarianceIcon } from "@/components/prep-orders/variance-icon";
import { DetailTableEmpty, DetailTableStack, DetailTableToolbar } from "./detail-table-parts";

type PrepOrder = {
  id: string;
  number: number | null;
  status: string;
  target_qty: number | null;
  qty_to_prep: number | null;
  yield_variance_reason: string | null;
  planned_date: string;
};

/** "Prep orders" tab on the prep item detail page. */
export function PrepOrderHistoryTable({ orders, itemUnit }: { orders: PrepOrder[]; itemUnit: string }) {
  const [q, setQ] = useState("");

  const filtered = orders.filter(
    (order) =>
      order.id.slice(0, 8).toUpperCase().includes(q.trim().toUpperCase()) ||
      formatDate(order.planned_date).toLowerCase().includes(q.trim().toLowerCase()),
  );

  const { rows: sorted, sortHead } = useTableSort(filtered, {
    number: { type: "number", value: (o) => o.number },
    date: { type: "date", value: (o) => o.planned_date },
    qty: { type: "number", value: (o) => o.qty_to_prep },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  if (orders.length === 0) return <DetailTableEmpty>No prep orders yet.</DetailTableEmpty>;

  return (
    <DetailTableStack>
      <DetailTableToolbar query={q} onQuery={setQ} label="Search prep orders" />
      {filtered.length === 0 ? (
        <DetailTableEmpty>No matching prep orders.</DetailTableEmpty>
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("number", "Number")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Button variant="textLink" href={`/prep-orders/${order.id}`}>
                      {order.number != null ? formatNo(order.number) : order.id.slice(0, 8).toUpperCase()}
                    </Button>
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{formatDate(order.planned_date)}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {order.qty_to_prep != null ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-1)" }}>
                        <Qty value={order.qty_to_prep} unit={itemUnit} bare />
                        {order.target_qty != null && order.qty_to_prep !== order.target_qty && (
                          <VarianceIcon
                            targetQty={order.target_qty}
                            actualQty={order.qty_to_prep}
                            unit={itemUnit}
                            reason={order.yield_variance_reason}
                          />
                        )}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{itemUnit}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
    </DetailTableStack>
  );
}
