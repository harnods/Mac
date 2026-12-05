"use client";

import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, Button, useLocalPagedRows, useTableSort } from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { DetailTableEmpty, DetailTableStack, DetailTableToolbar } from "./detail-table-parts";

type RecipeIngredient = {
  id: string;
  quantity: number;
  unit: string;
  item: { id: string; name: string; deleted_at: string | null } | null;
};

/** The product's recipe ingredients, read-only, on the product detail page. */
export function LinkedRecipeIngredientsTable({ ingredients }: { ingredients: RecipeIngredient[] }) {
  const [q, setQ] = useState("");
  const filtered = ingredients.filter((ri) =>
    (ri.item?.name ?? "").toLowerCase().includes(q.trim().toLowerCase()),
  );
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    ingredient: { type: "text", value: (ri) => ri.item?.name },
    qty: { type: "number", value: (ri) => ri.quantity },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <DetailTableStack>
      <DetailTableToolbar query={q} onQuery={setQ} label="Search ingredients" />
      {filtered.length === 0 ? (
        <DetailTableEmpty>No ingredients found.</DetailTableEmpty>
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
                <TableHeaderCell style={{ minWidth: 240 }}>{sortHead("ingredient", "Ingredient")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((ri) => (
                <TableRow key={ri.id}>
                  <TableCell align="right" className="pxl-datatable__index">{sorted.indexOf(ri) + 1}</TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {ri.item ? (
                      <Button variant="textLink" href={`/inventory/ingredients/${ri.item.id}`}>{ri.item.name}</Button>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={ri.quantity} unit={ri.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{ri.unit}</TableCell>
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
