"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, Button, useLocalPagedRows, useTableSort } from "@/pixel";
import { DetailTableEmpty, DetailTableStack, DetailTableToolbar } from "./detail-table-parts";

type SetItem = {
  product_id: string;
  qty: number;
  product: { id: string; name: string; unit: string } | null;
};

/** The products a set includes, read-only, on the set's detail page. */
export function SetIncludedProductsTable({ items }: { items: SetItem[] }) {
  const [q, setQ] = useState("");
  const filtered = items.filter((si) =>
    (si.product?.name ?? "").toLowerCase().includes(q.trim().toLowerCase()),
  );
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    product: { type: "text", value: (si) => si.product?.name },
    qty: { type: "number", value: (si) => si.qty },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <DetailTableStack>
      <DetailTableToolbar query={q} onQuery={setQ} label="Search products" />
      {filtered.length === 0 ? (
        <DetailTableEmpty>No products found.</DetailTableEmpty>
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
                <TableHeaderCell>{sortHead("product", "Product")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((si) => (
                <TableRow key={si.product_id}>
                  <TableCell align="right" className="pxl-datatable__index">{sorted.indexOf(si) + 1}</TableCell>
                  <TableCell>
                    {si.product ? (
                      <Button variant="textLink" href={`/inventory/products/${si.product.id}`}>{si.product.name}</Button>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">{si.qty}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{si.product?.unit ?? "pcs"}</TableCell>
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
