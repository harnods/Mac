"use client";

import { useState, type ReactNode } from "react";
import {
  Button,
  DetailSection,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  type TabItem,
  useLocalPagedRows,
  useTableSort,
} from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { formatDate } from "@/lib/format";
import type { UnitCode } from "@/lib/supabase/types";
import { UnitConversionsPanel, type UnitConversionRow } from "@/components/inventory/unit-conversions-panel";
import { RecipeDrawerTrigger } from "@/components/recipes/recipe-drawer";
import { QuickAdjustDialog } from "@/components/inventory/quick-adjust-dialog";
import { DetailTableEmpty, DetailTableStack, DetailTableToolbar } from "./detail-table-parts";

const TYPE_LABEL: Record<string, string> = {
  purchase: "Purchase",
  pr_approved: "PR Approved",
  pr_rejected: "PR Rejected",
  adjustment_in: "Stock in",
  adjustment_out: "Stock out",
  prep_consumption: "Prep consumption",
  prep_output: "Prep output",
  count_adjustment: "Stock count",
  daily_count_adjustment: "Daily stock count",
  sales_consumption: "Sales",
  reservation: "Reservation",
  reservation_release: "Reservation release",
};

const TYPE_HREF: Record<string, (refId: string) => string> = {
  purchase: (id) => `/purchasing/purchases/${id}`,
  pr_approved: (id) => `/purchasing/requests/${id}`,
  pr_rejected: (id) => `/purchasing/requests/${id}`,
  prep_consumption: (id) => `/prep-orders/${id}`,
  prep_output: (id) => `/prep-orders/${id}`,
  sales_consumption: (id) => `/sales/${id}`,
  count_adjustment: (id) => `/stock/counts/${id}`,
  daily_count_adjustment: (id) => `/stock/daily-counts/${id}`,
};

export type LedgerRow = {
  id: string;
  type: string;
  ref_id: string | null;
  qty_delta: number;
  on_hand_after: number;
  reserved_after: number;
  note: string | null;
  created_at: string;
};

export type UsedInRecipeRow = {
  id: string;
  name: string;
  recipeType: string;
  quantity: number;
  unit: UnitCode;
  product: { id: string; name: string; type: string; unit: UnitCode } | null;
};

type Tab = "prep" | "recipe" | "stock" | "recipes" | "conversions" | "suppliers" | "changelog";

/**
 * The related records of an item (details-page-format.md § C.4): Pixel Tabs,
 * each panel a table with a right-aligned toolbar. With only stock movements
 * to show, it is a plain titled section instead.
 */
export function ItemUsageTabs({
  ledger,
  itemUnit,
  usedInRecipes,
  unitConversions,
  itemId,
  canEditConversions = false,
  itemName,
  onHand,
  purchaseUnit,
  purchaseUnitQty,
  canManualAdjust = false,
  showReserved = true,
  units = [],
  prepOrdersSlot,
  ownRecipeSlot,
  suppliersSlot,
  changelogSlot,
}: {
  ledger: LedgerRow[];
  itemUnit: UnitCode;
  usedInRecipes?: UsedInRecipeRow[];
  /** When provided, adds a leading "Prep orders" tab (prep items only). */
  prepOrdersSlot?: ReactNode;
  /** When provided, adds a "Recipe" tab: the recipe that makes this item (prep items), as on a product. */
  ownRecipeSlot?: ReactNode;
  /** When provided, adds a trailing "Suppliers" tab (ingredients only). */
  suppliersSlot?: ReactNode;
  /** When provided, adds a last "Changelog" tab. */
  changelogSlot?: ReactNode;
  unitConversions?: UnitConversionRow[];
  itemId?: string;
  canEditConversions?: boolean;
  itemName?: string;
  onHand?: number;
  purchaseUnit?: string | null;
  purchaseUnitQty?: number | null;
  canManualAdjust?: boolean;
  showReserved?: boolean;
  units?: string[];
}) {
  const hasRecipeTab = usedInRecipes !== undefined;
  const hasConversionTab = unitConversions !== undefined && itemId !== undefined;
  const hasPrepTab = prepOrdersSlot !== undefined;
  const hasSuppliersTab = suppliersSlot !== undefined;
  const hasOwnRecipeTab = ownRecipeSlot !== undefined;
  const hasChangelogTab = changelogSlot !== undefined;
  const [tab, setTab] = useState<Tab>(hasPrepTab ? "prep" : "stock");

  const movementsProps = {
    ledger,
    itemUnit,
    itemId,
    itemName,
    onHand,
    purchaseUnit,
    purchaseUnitQty,
    unitConversions,
    canManualAdjust,
    showReserved,
  };

  if (!hasRecipeTab && !hasConversionTab && !hasPrepTab && !hasSuppliersTab && !hasChangelogTab && !hasOwnRecipeTab) {
    return (
      <DetailSection title="Stock movements">
        <StockMovementsTable {...movementsProps} />
      </DetailSection>
    );
  }

  const items: TabItem[] = [
    ...(hasPrepTab ? [{ value: "prep", label: "Prep orders" }] : []),
    ...(hasOwnRecipeTab ? [{ value: "recipe", label: "Recipe" }] : []),
    { value: "stock", label: "Stock movements" },
    ...(hasRecipeTab ? [{ value: "recipes", label: "Used in recipes" }] : []),
    ...(hasConversionTab ? [{ value: "conversions", label: "Unit conversions" }] : []),
    ...(hasSuppliersTab ? [{ value: "suppliers", label: "Suppliers" }] : []),
    ...(hasChangelogTab ? [{ value: "changelog", label: "Changelog" }] : []),
  ];

  return (
    // Tabs in the stage: 24px to their content (owner rule).
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
      <Tabs items={items} value={tab} onChange={(v) => setTab(v as Tab)} />

      {tab === "changelog" && hasChangelogTab ? (
        <>{changelogSlot}</>
      ) : tab === "recipe" && hasOwnRecipeTab ? (
        <>{ownRecipeSlot}</>
      ) : tab === "prep" && hasPrepTab ? (
        <>{prepOrdersSlot}</>
      ) : tab === "suppliers" && hasSuppliersTab ? (
        <>{suppliersSlot}</>
      ) : tab === "stock" ? (
        <StockMovementsTable {...movementsProps} />
      ) : tab === "recipes" && hasRecipeTab ? (
        <UsedInRecipesTable recipes={usedInRecipes} />
      ) : hasConversionTab ? (
        <UnitConversionsPanel
          itemId={itemId}
          itemUnit={itemUnit}
          conversions={unitConversions}
          canEdit={canEditConversions}
          units={units}
        />
      ) : null}
    </div>
  );
}

function StockMovementsTable({
  ledger,
  itemUnit,
  itemId,
  itemName,
  onHand,
  purchaseUnit,
  purchaseUnitQty,
  unitConversions,
  canManualAdjust = false,
  showReserved = true,
}: {
  ledger: LedgerRow[];
  itemUnit: UnitCode;
  itemId?: string;
  itemName?: string;
  onHand?: number;
  purchaseUnit?: string | null;
  purchaseUnitQty?: number | null;
  unitConversions?: { from_unit: string; factor: number; to_unit: string }[];
  canManualAdjust?: boolean;
  showReserved?: boolean;
}) {
  const [q, setQ] = useState("");
  const [adjustOpen, setAdjustOpen] = useState(false);

  const showManualAdjust =
    canManualAdjust && itemId !== undefined && itemName !== undefined && onHand !== undefined;

  const needle = q.trim().toLowerCase();
  const filtered = ledger.filter((row) => {
    const label = TYPE_LABEL[row.type] ?? row.type;
    return label.toLowerCase().includes(needle) || (row.note ?? "").toLowerCase().includes(needle);
  });
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    number: { type: "text", value: (r) => r.ref_id },
    date: { type: "date", value: (r) => r.created_at },
    type: { type: "text", value: (r) => TYPE_LABEL[r.type] ?? r.type },
    note: { type: "text", value: (r) => r.note },
    qty: { type: "number", value: (r) => Number(r.qty_delta) },
    onHand: { type: "number", value: (r) => Number(r.on_hand_after) },
    reserved: { type: "number", value: (r) => Number(r.reserved_after) },
    available: { type: "number", value: (r) => Number(r.on_hand_after) - Number(r.reserved_after) },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  return (
    <DetailTableStack>
      <DetailTableToolbar
        query={q}
        onQuery={setQ}
        label="Search movements"
        actions={
          showManualAdjust ? (
            <Button variant="tertiary" onClick={() => setAdjustOpen(true)}>
              Manual stock in/out
            </Button>
          ) : undefined
        }
      />
      {ledger.length === 0 ? (
        <DetailTableEmpty>No transactions recorded yet.</DetailTableEmpty>
      ) : filtered.length === 0 ? (
        <DetailTableEmpty>No matching transactions.</DetailTableEmpty>
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{sortHead("number", "Number")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("date", "Date")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("type", "Type")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("note", "Note")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("onHand", "On hand")}</TableHeaderCell>
                {showReserved && <TableHeaderCell align="right">{sortHead("reserved", "Reserved")}</TableHeaderCell>}
                <TableHeaderCell align="right">{sortHead("available", "Available")}</TableHeaderCell>
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((row) => {
                const availableAfter = Number(row.on_hand_after) - Number(row.reserved_after);
                const delta = Number(row.qty_delta);
                const href = row.ref_id && TYPE_HREF[row.type] ? TYPE_HREF[row.type](row.ref_id) : null;
                const number = row.ref_id ? `#${row.ref_id.slice(0, 8)}` : null;

                return (
                  <TableRow key={row.id}>
                    <TableCell className="pxl-datatable__td--nowrap">
                      {number && href ? (
                        <Button variant="textLink" href={href}>
                          {number}
                        </Button>
                      ) : (
                        number ?? "—"
                      )}
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap">{formatDate(row.created_at)}</TableCell>
                    <TableCell>{TYPE_LABEL[row.type] ?? row.type}</TableCell>
                    <TableCell>{row.note || "—"}</TableCell>
                    <TableCell
                      align="right"
                      className="pxl-datatable__td--nowrap"
                      style={{
                        color: delta >= 0 ? "var(--mp-colors-text-success)" : "var(--mp-colors-text-danger)",
                      }}
                    >
                      {delta >= 0 ? "+" : "−"}
                      <Qty value={Math.abs(delta)} unit={itemUnit} bare />
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      <Qty value={Number(row.on_hand_after)} unit={itemUnit} bare />
                    </TableCell>
                    {showReserved && (
                      <TableCell align="right" className="pxl-datatable__td--nowrap">
                        <Qty value={Number(row.reserved_after)} unit={itemUnit} bare />
                      </TableCell>
                    )}
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      <Qty value={availableAfter} unit={itemUnit} bare />
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{itemUnit}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pagination}
        </div>
      )}

      {showManualAdjust && (
        <QuickAdjustDialog
          open={adjustOpen}
          onOpenChange={setAdjustOpen}
          itemId={itemId!}
          itemName={itemName!}
          itemUnit={itemUnit}
          unitConversions={unitConversions}
          purchaseUnit={purchaseUnit}
          purchaseUnitQty={purchaseUnitQty}
          onHand={onHand!}
        />
      )}
    </DetailTableStack>
  );
}

function UsedInRecipesTable({ recipes }: { recipes: UsedInRecipeRow[] }) {
  const [q, setQ] = useState("");

  const needle = q.trim().toLowerCase();
  const filtered = recipes.filter(
    (recipe) =>
      recipe.name.toLowerCase().includes(needle) ||
      (recipe.product?.name ?? "").toLowerCase().includes(needle),
  );
  const { rows: sorted, sortHead } = useTableSort(filtered, {
    recipe: { type: "text", value: (r) => r.name },
    type: { type: "text", value: (r) => (r.recipeType === "product" ? "Product" : "Prep item") },
    qty: { type: "number", value: (r) => r.quantity },
  });
  const { pageRows, pagination } = useLocalPagedRows(sorted);

  if (recipes.length === 0) {
    return <DetailTableEmpty>This ingredient is not used in any recipes yet.</DetailTableEmpty>;
  }

  return (
    <DetailTableStack>
      <DetailTableToolbar query={q} onQuery={setQ} label="Search recipes" />
      {filtered.length === 0 ? (
        <DetailTableEmpty>No matching recipes.</DetailTableEmpty>
      ) : (
        <div>
          <Table packed>
            <TableHead>
              <TableRow>
                <TableHeaderCell style={{ minWidth: 240 }}>{sortHead("recipe", "Recipe")}</TableHeaderCell>
                <TableHeaderCell>{sortHead("type", "Type")}</TableHeaderCell>
                <TableHeaderCell align="right">{sortHead("qty", "Qty")}</TableHeaderCell>
                <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((recipe) => (
                <TableRow key={`${recipe.id}-${recipe.unit}-${recipe.quantity}`}>
                  <TableCell className="pxl-datatable__td--nowrap">
                    {/* The name opens the recipe preview drawer. */}
                    <RecipeDrawerTrigger
                      recipeId={recipe.id}
                      recipeName={recipe.name}
                      trigger={(onClick) => (
                        <Button variant="textLink" onClick={onClick}>
                          {recipe.name}
                        </Button>
                      )}
                    />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap">{recipe.recipeType === "product" ? "Product" : "Prep item"}</TableCell>
                  <TableCell align="right" className="pxl-datatable__td--nowrap">
                    <Qty value={recipe.quantity} unit={recipe.unit} bare />
                  </TableCell>
                  <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{recipe.unit}</TableCell>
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
