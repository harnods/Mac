"use client";

import { useState } from "react";
import {
  Button,
  EmptyState,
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
import { formatNum } from "@/lib/units";

type SalesEntryItem = {
  id: string;
  qty: number;
  unit: string;
  product: { id: string; name: string } | null;
  /** "Iced, Large" when a variant was sold. */
  variantName?: string | null;
};

const lineName = (item: SalesEntryItem) =>
  item.product ? (item.variantName ? `${item.product.name} - ${item.variantName}` : item.product.name) : "";

/**
 * A sales entry's products (details-page-format.md § A.5): a right-aligned
 * search above a read-only Pixel Table.
 */
export function SalesEntryItemsTable({ items }: { items: SalesEntryItem[] }) {
  const [q, setQ] = useState("");
  const filtered = items.filter((item) => lineName(item).toLowerCase().includes(q.toLowerCase()));
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    product: { type: "text", value: (item) => lineName(item) },
    qty: { type: "number", value: (item) => Number(item.qty) },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <Input
          variant="search"
          aria-label="Search products"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ("")}
          style={{ minWidth: "var(--mp-spacing-64)" }}
        />
      </div>
      {filtered.length === 0 ? (
        <EmptyState inline title="No results found" description="Try another search." />
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
                <TableHeaderCell style={{ minWidth: 240 }}>{sortHead("product", "Product")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
                {/* The unit in its own column, after the qty (owner). */}
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell align="right" className="pxl-datatable__index">{sorted.indexOf(item) + 1}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {item.product ? (
                      <Button variant="textLink" href={`/inventory/products/${item.product.id}`}>{lineName(item)}</Button>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {formatNum(Number(item.qty))}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{item.unit}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}
      <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
        Showing {filtered.length} of {items.length} products
      </Text>
    </div>
  );
}
