"use client";

import { Badge, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, Text, badgeColor, useProgressiveRows, useTableSort } from "@/pixel";
import { formatNum } from "@/lib/units";
import { formatRp } from "@/lib/format";
import { IngredientDrawerTrigger } from "@/components/inventory/ingredient-drawer";
import type { RecipeCostLine, RecipeCostSource } from "@/lib/cogs-server";

/** Where a line's cost comes from, when it isn't the average purchase cost. */
const SOURCE_LABEL: Record<RecipeCostSource, string> = {
  avg: "Average purchase cost",
  last: "Last purchase cost",
  // Never bought yet: the default cost set on the ingredient.
  default: "Est.",
  recipe: "From its own recipe",
};

type RecipeIngredient = {
  id: string;
  quantity: number;
  unit: string;
  item: { id: string; name: string; deleted_at: string | null; category?: { name: string } | null } | null;
};

/** The recipe's ingredient lines as a read-only Pixel Table. */
export function RecipeIngredientsList({
  rows,
  showCost = true,
}: {
  rows: { ri: RecipeIngredient; line: RecipeCostLine }[];
  /** Cost column is Super-admin only. When false the whole column is dropped. */
  showCost?: boolean;
}) {
  // Progressive loading: more rows as the list scrolls (owner).
  const { rows: sorted, sortHead } = useTableSort(rows, {
    ingredient: { type: "text", value: (r) => r.ri.item?.name },
    qty: { type: "number", value: (r) => Number(r.ri.quantity) },
    cost: { type: "number", value: (r) => r.line.cost },
  });
  const { visibleRows: pageRows, wrap } = useProgressiveRows(sorted, { noun: "ingredients" });
  if (rows.length === 0) {
    return <Text size="body">No ingredients.</Text>;
  }

  return (
    <div>
    {wrap(
    <Table packed>
      <TableHead>
        <TableRow>
          {/* No row number (owner); the name gets room; the unit in its own column. */}
          <TableHeaderCell style={{ minWidth: 280 }}>{sortHead("ingredient", "Ingredient")}</TableHeaderCell>
          <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
          <TableHeaderCell>Unit</TableHeaderCell>
          {showCost && <TableHeaderCell align="right">{sortHead("cost", "Cost")}</TableHeaderCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {pageRows.map(({ ri, line }) => (
          <TableRow key={ri.id}>
            <TableCell>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                {ri.item && !ri.item.deleted_at
                  ? <IngredientDrawerTrigger itemId={ri.item.id} itemName={ri.item.name} />
                  : ri.item?.name ?? "—"}
                {ri.item?.deleted_at && <Badge color={badgeColor("deleted")}>Deleted</Badge>}
              </span>
              {/* The ingredient's category under its name. */}
              {ri.item?.category?.name && (
                <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                  {ri.item.category.name}
                </Text>
              )}
            </TableCell>
            <TableCell align="right" className="pxl-datatable__td--nowrap">
              {formatNum(Number(ri.quantity))}
            </TableCell>
            <TableCell className="pxl-datatable__td--nowrap">{ri.unit}</TableCell>
            {showCost && (
              <TableCell align="right" className="pxl-datatable__td--nowrap">
                {line.cost != null ? (
                  <>
                    {formatRp(line.cost)}
                    {line.source && line.source !== "avg" && (
                      <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                        {SOURCE_LABEL[line.source]}
                      </Text>
                    )}
                  </>
                ) : (
                  "—"
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>,
    )}
    </div>
  );
}
