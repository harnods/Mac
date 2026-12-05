"use client";

import { useState } from "react";
import {
  Button,
  DetailBody,
  DetailSection,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  InfoList,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  useTableSort,
} from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { formatRp } from "@/lib/format";
import { getRecipeDrawerData } from "@/app/actions/recipes";
import type { RecipeDrawerData } from "@/app/actions/recipes";
import type { RecipeCostSource } from "@/lib/cogs-server";

const SOURCE_LABEL: Record<RecipeCostSource, string> = {
  avg: "avg cost",
  last: "last cost",
  default: "est.",
  recipe: "from recipe",
};

const NO_INGREDIENTS: RecipeDrawerData["ingredients"] = [];

type Props = {
  recipeId: string;
  recipeName: string;
  /** Custom trigger element; receives the open handler. Defaults to the recipe name as a text link. */
  trigger?: (onClick: () => void) => React.ReactNode;
};

/** A recipe's summary in a Pixel Drawer, opened from its name. */
export function RecipeDrawerTrigger({ recipeId, recipeName, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<RecipeDrawerData | null>(null);
  const [loading, setLoading] = useState(false);
  const { rows: ingredients, sortHead } = useTableSort(data?.ingredients ?? NO_INGREDIENTS, {
    ingredient: { type: "text", value: (r) => r.name },
    qty: { type: "number", value: (r) => r.quantity },
    cost: { type: "number", value: (r) => r.cost },
  });

  function handleOpen() {
    setOpen(true);
    // Always refetch so cost/COGS visibility reflects the current (or previewed
    // via "View as") role — never a stale cached payload.
    setLoading(true);
    getRecipeDrawerData(recipeId).then((d) => {
      setData(d);
      setLoading(false);
    });
  }

  return (
    <>
      {trigger ? trigger(handleOpen) : (
        <Button variant="textLink" onClick={handleOpen}>
          {recipeName}
        </Button>
      )}

      <Drawer isOpen={open} onClose={() => setOpen(false)} size="lg">
        <DrawerHeader>
          {data?.name ?? recipeName}
          <DrawerCloseButton onClose={() => setOpen(false)} />
        </DrawerHeader>

        <DrawerBody>
          {loading && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }} aria-busy="true">
              <Skeleton width="60%" height={20} />
              <Skeleton width="80%" height={20} />
              <Skeleton width="40%" height={20} />
            </div>
          )}

          {!loading && data && (
            <DetailBody>
              <InfoList
                rows={[
                  { label: "Type", value: data.recipeType === "wip" ? "For prep item" : "Product" },
                  { label: "Output", value: data.productName, hidden: !data.productName },
                  {
                    label: "Yield",
                    value: (
                      <>
                        <Qty value={data.yieldQty} unit={data.yieldUnit ?? "pcs"} /> per batch
                      </>
                    ),
                  },
                ]}
              />

              {data.ingredients.length > 0 && (
                <DetailSection title="Ingredients">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeaderCell>{sortHead("ingredient", "Ingredient")}</TableHeaderCell>
                        <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
                        {data.showCost && <TableHeaderCell align="right">{sortHead("cost", "Cost")}</TableHeaderCell>}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {ingredients.map((ing, idx) => (
                        <TableRow key={`${ing.id}-${idx}`}>
                          <TableCell>{ing.name}</TableCell>
                          <TableCell align="right" className="pxl-datatable__td--nowrap">
                            <Qty value={ing.quantity} unit={ing.unit} />
                          </TableCell>
                          {data.showCost && (
                            <TableCell align="right" className="pxl-datatable__td--nowrap">
                              {ing.cost != null ? (
                                <>
                                  {formatRp(ing.cost)}
                                  {ing.source && ing.source !== "avg" && (
                                    <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
                                      {SOURCE_LABEL[ing.source]}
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
                  {data.showCost && (
                    <InfoList
                      rows={[
                        {
                          label: "Total COGS",
                          value: `${formatRp(data.totalCost ?? 0)}${data.hasIncompleteCost ? " (incomplete)" : ""}`,
                        },
                        {
                          label: `Cost per ${data.yieldUnit ?? "unit"}`,
                          hidden: data.yieldQty === 1,
                          value: formatRp(data.costPerYieldUnit ?? 0),
                        },
                      ]}
                    />
                  )}
                </DetailSection>
              )}

              <div>
                <Button variant="textLink" href={`/recipes/${data.id}`} onClick={() => setOpen(false)}>
                  View recipe page
                </Button>
              </div>
            </DetailBody>
          )}
        </DrawerBody>
      </Drawer>
    </>
  );
}
