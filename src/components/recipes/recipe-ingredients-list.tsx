"use client";

import { Badge, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, Text, badgeColor, useLocalPagedRows } from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { formatRp } from "@/lib/format";
import { IngredientDrawerTrigger } from "@/components/inventory/ingredient-drawer";
import type { RecipeCostLine, RecipeCostSource } from "@/lib/cogs-server";

const SOURCE_LABEL: Record<RecipeCostSource, string> = {
  avg: "avg cost",
  last: "last cost",
  default: "est.",
  recipe: "from recipe",
};

type RecipeIngredient = {
  id: string;
  quantity: number;
  unit: string;
  item: { id: string; name: string; deleted_at: string | null } | null;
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
  // Numbered on the full list, so the numbers carry on across pages.
  const numbered = rows.map((r, i) => ({ ...r, n: i + 1 }));
  const { pageRows, pagination } = useLocalPagedRows(numbered);
  if (rows.length === 0) {
    return <Text size="body">No ingredients.</Text>;
  }

  return (
    <div>
    <Table packed>
      <TableHead>
        <TableRow>
          <TableHeaderCell align="right">No.</TableHeaderCell>
          <TableHeaderCell>Ingredient</TableHeaderCell>
          <TableHeaderCell align="right">Qty</TableHeaderCell>
          {showCost && <TableHeaderCell align="right">Cost</TableHeaderCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {pageRows.map(({ ri, line, n }) => (
          <TableRow key={ri.id}>
            <TableCell align="right">{n}</TableCell>
            <TableCell>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                {ri.item && !ri.item.deleted_at
                  ? <IngredientDrawerTrigger itemId={ri.item.id} itemName={ri.item.name} />
                  : ri.item?.name ?? "—"}
                {ri.item?.deleted_at && <Badge color={badgeColor("deleted")}>Deleted</Badge>}
              </span>
            </TableCell>
            <TableCell align="right" className="pxl-datatable__td--nowrap">
              <Qty value={ri.quantity} unit={ri.unit} />
            </TableCell>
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
    </Table>
    {pagination}
    </div>
  );
}
