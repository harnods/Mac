"use client";

import { useState } from "react";
import {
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
} from "@/pixel";
import { formatNum } from "@/lib/units";

type SalesEntryItem = {
  id: string;
  qty: number;
  unit: string;
  product: { id: string; name: string } | null;
};

/**
 * A sales entry's products (details-page-format.md § A.5): a right-aligned
 * search above a read-only Pixel Table.
 */
export function SalesEntryItemsTable({ items }: { items: SalesEntryItem[] }) {
  const [q, setQ] = useState("");
  const filtered = items.filter((item) => (item.product?.name ?? "").toLowerCase().includes(q.toLowerCase()));
  const { pageRows, pagination } = useLocalPagedRows(filtered);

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
                <TableHeaderCell align="right">No.</TableHeaderCell>
                <TableHeaderCell>Product</TableHeaderCell>
                <TableHeaderCell align="right">Qty sold</TableHeaderCell>
                {/* The unit in its own column, after the qty (owner). */}
                <TableHeaderCell>Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell align="right">{filtered.indexOf(item) + 1}</TableCell>
                  <TableCell>{item.product?.name ?? "—"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    {formatNum(Number(item.qty))}
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{item.unit}</TableCell>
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
