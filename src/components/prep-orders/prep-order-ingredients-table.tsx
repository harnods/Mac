"use client";

import { useState } from "react";
import {
  DetailSection,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { Muted } from "@/components/stock/stock-ui";

type PrepOrderItem = {
  id: string;
  item_id: string;
  qty_needed: number;
  unit: string;
  item: { id: string; name: string } | null;
};

/** A prep order's ingredients (the transaction's line items), with a right-aligned search. */
export function PrepOrderIngredientsTable({
  items,
  columnLabel,
}: {
  items: PrepOrderItem[];
  columnLabel: string;
}) {
  const [q, setQ] = useState("");
  const filtered = items.filter((oi) => (oi.item?.name ?? "").toLowerCase().includes(q.toLowerCase()));
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    ingredient: { type: "text", value: (oi) => oi.item?.name },
    qty: { type: "number", value: (oi) => oi.qty_needed },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);
  const empty = (text: string) => (
    <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
      {text}
    </Text>
  );

  return (
    <DetailSection
      title="Ingredients"
      actions={
        items.length > 0 ? (
          <Input
            variant="search"
            aria-label="Search ingredients"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ("")}
          />
        ) : undefined
      }
    >
      {items.length === 0 ? (
        empty("No ingredients.")
      ) : filtered.length === 0 ? (
        empty("No matching ingredients.")
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
                <TableHeaderCell>{sortHead("ingredient", "Ingredient")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("qty", columnLabel)}</TableHeaderCell>
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((oi) => (
                <TableRow key={oi.id}>
                  <TableCell align="right" className="pxl-datatable__index">
                    <Muted>{sorted.indexOf(oi) + 1}</Muted>
                  </TableCell>
                  <TableCell>{oi.item?.name ?? "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={oi.qty_needed} unit={oi.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{oi.unit}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
    </DetailSection>
  );
}
