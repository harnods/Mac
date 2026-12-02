"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Autocomplete,
  Badge,
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Input,
  Radio,
  RowActions,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  badgeColor,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { Muted } from "@/components/stock/stock-ui";
import { convert, formatNum, compatibleUnits, parseDecimal } from "@/lib/units";
import { createPrepOrder } from "@/app/actions/prep-orders";
import type { RecipeForPrep } from "@/app/(app)/prep-orders/new/page";
import type { UnitCode } from "@/lib/supabase/types";

const NOTES_MAX = 500;

type PrepMode = "count" | "ingredient";

type IngredientRow = {
  item_id: string;
  item_name: string;
  recipe_unit: string;
  qty_per_batch: number;
  item_base_unit: string;
  on_hand: number;
  reserved: number;
};

type ComputedRow = IngredientRow & {
  needed: number | null;
  on_hand_in_recipe_unit: number;
  reserved_in_recipe_unit: number;
  available_in_recipe_unit: number;
  sufficient: boolean;
  // display
  displayUnit: string;
  compatUnits: string[];
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// Convert a value from recipe_unit → displayUnit
function toDisplay(val: number, recipeUnit: string, displayUnit: string): number {
  if (recipeUnit === displayUnit) return val;
  return convert(val, recipeUnit as UnitCode, displayUnit as UnitCode) ?? val;
}

export function PrepOrderForm({ recipes }: { recipes: RecipeForPrep[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const [prepDate, setPrepDate] = useState(todayIso());
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);

  // Mode
  const [prepMode, setPrepMode] = useState<PrepMode>("count");

  // Count mode
  const [batchCount, setBatchCount] = useState("");

  // Ingredient mode
  const [calcIngredientId, setCalcIngredientId] = useState<string | null>(null);
  const [calcQty, setCalcQty] = useState("");
  const [calcUnit, setCalcUnit] = useState<string | null>(null);

  // Per-row display units (item_id → displayUnit)
  const [rowDisplayUnits, setRowDisplayUnits] = useState<Record<string, string>>({});

  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{
    recipe?: string;
    batches?: string;
    calcIngredient?: string;
    calcQty?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const selectedRecipe = recipes.find((r) => r.id === selectedRecipeId) ?? null;

  // Build ingredient rows
  const ingredientRows: IngredientRow[] = selectedRecipe
    ? selectedRecipe.recipe_items
        .filter((ri) => ri.item !== null && ri.item.deleted_at === null)
        .map((ri) => ({
          item_id: ri.item_id,
          item_name: ri.item!.name,
          recipe_unit: ri.unit,
          qty_per_batch: ri.quantity,
          item_base_unit: ri.item!.unit,
          on_hand: Number(ri.item!.on_hand),
          reserved: Number(ri.item!.reserved),
        }))
    : [];

  // The rows for a given prep count (needed / sufficient depend on it).
  const buildRows = (batches: number, validBatches: boolean): ComputedRow[] => ingredientRows.map((row) => {
    const needed = validBatches ? row.qty_per_batch * batches : null;
    const toRecipeUnit = (val: number) => convert(val, row.item_base_unit, row.recipe_unit) ?? val;
    const on_hand_in_recipe_unit = toRecipeUnit(row.on_hand);
    const reserved_in_recipe_unit = toRecipeUnit(row.reserved);
    const available_in_recipe_unit = on_hand_in_recipe_unit - reserved_in_recipe_unit;
    const sufficient = needed !== null && available_in_recipe_unit >= needed;
    const compatUnits = compatibleUnits(row.recipe_unit as UnitCode);
    const displayUnit = rowDisplayUnits[row.item_id] ?? row.recipe_unit;
    return {
      ...row,
      needed,
      on_hand_in_recipe_unit,
      reserved_in_recipe_unit,
      available_in_recipe_unit,
      sufficient,
      displayUnit,
      compatUnits,
    };
  });

  // Rows without a prep count: what the ingredient-mode calculation reads.
  const baseRows = buildRows(NaN, false);

  // ── Ingredient-mode calculation ─────────────────────────────────────────────
  const calcIngredientRow = baseRows.find((r) => r.item_id === calcIngredientId) ?? null;
  const calcQtyNum = parseDecimal(calcQty);
  const validCalcQty = !isNaN(calcQtyNum) && calcQtyNum > 0;

  // Picking an ingredient resets the qty and starts in the recipe's unit.
  function pickCalcIngredient(id: string | null) {
    setCalcIngredientId(id);
    setCalcUnit(baseRows.find((r) => r.item_id === id)?.recipe_unit ?? null);
    setCalcQty("");
  }

  type IngredientLimit = { name: string; maxPreps: number };

  const ingredientCalc: {
    prepsFromSelected: number;
    maxPossible: number;
    limitingIngredient: IngredientLimit | null;
    otherNeeded: { name: string; qty: number; unit: string }[];
  } | null = (() => {
    if (!calcIngredientRow || !validCalcQty || !calcUnit || calcIngredientRow.qty_per_batch <= 0) return null;

    const enteredInRecipeUnit =
      convert(calcQtyNum, calcUnit as UnitCode, calcIngredientRow.recipe_unit as UnitCode) ?? calcQtyNum;
    const prepsFromSelected = enteredInRecipeUnit / calcIngredientRow.qty_per_batch;

    const limits: IngredientLimit[] = baseRows
      .filter((r) => r.item_id !== calcIngredientId)
      .map((r) => ({
        name: r.item_name,
        maxPreps: r.qty_per_batch > 0 ? r.available_in_recipe_unit / r.qty_per_batch : Infinity,
      }));

    const maxPossible = Math.max(0, Math.min(prepsFromSelected, ...limits.map((l) => l.maxPreps)));

    const limitingIngredient =
      maxPossible < Math.floor(prepsFromSelected) && limits.length > 0
        ? limits.reduce((a, b) => (a.maxPreps < b.maxPreps ? a : b), limits[0])
        : null;

    // How much of each OTHER ingredient is needed for maxPossible preps
    const otherNeeded = baseRows
      .filter((r) => r.item_id !== calcIngredientId)
      .map((r) => ({
        name: r.item_name,
        qty: r.qty_per_batch * maxPossible,
        unit: r.displayUnit,
      }));

    return { prepsFromSelected, maxPossible, limitingIngredient, otherNeeded };
  })();

  // In ingredient mode the prep count follows the calculation.
  const batches =
    prepMode === "ingredient" && ingredientCalc !== null ? ingredientCalc.maxPossible : parseDecimal(batchCount);
  const validBatches = !isNaN(batches) && batches > 0;
  const computedRows = buildRows(batches, validBatches);
  const insufficientCount = validBatches ? computedRows.filter((r) => !r.sufficient).length : 0;

  const yieldUnit = selectedRecipe?.unit ?? selectedRecipe?.product?.unit ?? "pcs";

  function resetRecipe() {
    setBatchCount("");
    setCalcIngredientId(null);
    setCalcQty("");
    setCalcUnit(null);
    setRowDisplayUnits({});
  }

  function setRowDisplayUnit(itemId: string, unit: string) {
    setRowDisplayUnits((prev) => ({ ...prev, [itemId]: unit }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    const next: typeof errors = {};
    if (!selectedRecipe) next.recipe = "You must select recipe";
    else if (!validBatches) {
      if (prepMode === "count") next.batches = "You must fill in preps above 0";
      else if (!calcIngredientRow) next.calcIngredient = "You must select ingredient";
      else next.calcQty = "You must fill in a qty that makes at least one prep";
    }
    setErrors(next);
    if (!selectedRecipe || !validBatches) return;

    const payload = {
      recipe_id: selectedRecipe.id,
      product_id: selectedRecipe.product_id,
      batch_count: batches,
      target_qty: batches * (selectedRecipe.yield_qty ?? 1),
      unit: yieldUnit,
      prep_date: prepDate,
      notes: notes || undefined,
      items: ingredientRows.map((row) => ({
        item_id: row.item_id,
        qty_needed: row.qty_per_batch * batches,
        unit: row.recipe_unit,
      })),
    };

    start(async () => {
      const res = await createPrepOrder(payload);
      if (!res.ok) {
        setServerError(res.error);
      } else {
        if (insufficientCount > 0) {
          toast.warning(
            `Prep order created with ${insufficientCount} insufficient ingredient${insufficientCount > 1 ? "s" : ""}`
          );
        } else {
          toast.success("Prep order created");
        }
        router.push(`/prep-orders/${res.id}`);
      }
    });
  }

  const recipeOptions = recipes.map((r) => ({
    value: r.id,
    label: r.product && r.product.name !== r.name ? `${r.name} · ${r.product.name}` : r.name,
  }));

  return (
    <FormLayout onSubmit={handleSubmit} isFullWidth>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <div style={{ maxWidth: "var(--form-max-width)" }}>
        <FormSection title="Prep details">
          <FormRow>
            <FormControl label="Date" htmlFor="prep-date" isRequired>
              <DatePicker id="prep-date" value={prepDate} onChange={setPrepDate} />
            </FormControl>

            <FormControl label="Recipe" isRequired isInvalid={!!errors.recipe} errorMessage={errors.recipe}>
              <Autocomplete
                aria-label="Recipe"
                placeholder="Select recipe"
                value={selectedRecipeId}
                onChange={(id) => {
                  setSelectedRecipeId(id);
                  resetRecipe();
                  setErrors({});
                }}
                isInvalid={!!errors.recipe}
                emptyText="No recipes found"
                options={recipeOptions}
              />
            </FormControl>
          </FormRow>

          {selectedRecipe && (
            <>
              <FormControl label="Prep by">
                <div style={{ display: "flex", gap: "var(--mp-spacing-6)" }}>
                  {(["count", "ingredient"] as PrepMode[]).map((mode) => (
                    <Radio
                      key={mode}
                      name="prep-mode"
                      value={mode}
                      label={mode === "count" ? "Set prep count" : "From ingredient"}
                      checked={prepMode === mode}
                      onChange={() => {
                        setPrepMode(mode);
                        resetRecipe();
                        setErrors({});
                      }}
                    />
                  ))}
                </div>
              </FormControl>

              {prepMode === "count" ? (
                <FormControl
                  label="Preps"
                  htmlFor="batch-count"
                  isRequired
                  isInvalid={!!errors.batches}
                  errorMessage={errors.batches}
                  helpText={
                    validBatches
                      ? `Target ${formatNum(batches * (selectedRecipe.yield_qty ?? 1))} ${yieldUnit}`
                      : undefined
                  }
                >
                  <Input
                    id="batch-count"
                    inputMode="decimal"
                    autoComplete="off"
                    value={batchCount}
                    onChange={(e) => {
                      setBatchCount(cleanDecimal(e.target.value));
                      setErrors((x) => ({ ...x, batches: undefined }));
                    }}
                    isInvalid={!!errors.batches}
                    isFullWidth
                  />
                </FormControl>
              ) : (
                <>
                  <FormRow>
                    <FormControl
                      label="Ingredient"
                      isRequired
                      isInvalid={!!errors.calcIngredient}
                      errorMessage={errors.calcIngredient}
                    >
                      <Autocomplete
                        aria-label="Ingredient"
                        placeholder="Select ingredient"
                        value={calcIngredientId}
                        onChange={(id) => {
                          pickCalcIngredient(id);
                          setErrors((x) => ({ ...x, calcIngredient: undefined }));
                        }}
                        isInvalid={!!errors.calcIngredient}
                        emptyText="No ingredients"
                        options={ingredientRows.map((r) => ({ value: r.item_id, label: r.item_name }))}
                      />
                    </FormControl>

                    <FormControl label="Qty" htmlFor="calc-qty" isRequired isInvalid={!!errors.calcQty} errorMessage={errors.calcQty}>
                      <div style={{ display: "flex", gap: "var(--mp-spacing-2)" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <Input
                            id="calc-qty"
                            inputMode="decimal"
                            autoComplete="off"
                            value={calcQty}
                            onChange={(e) => {
                              setCalcQty(cleanDecimal(e.target.value));
                              setErrors((x) => ({ ...x, calcQty: undefined }));
                            }}
                            disabled={!calcIngredientRow}
                            isInvalid={!!errors.calcQty}
                            isFullWidth
                          />
                        </div>
                        {calcIngredientRow && (
                          <div style={{ width: "var(--mp-sizes-22)", flexShrink: 0 }}>
                            <Select
                              aria-label="Unit"
                              value={calcUnit ?? ""}
                              onChange={(e) => setCalcUnit(e.target.value)}
                              options={compatibleUnits(calcIngredientRow.item_base_unit as UnitCode).map((u) => ({
                                value: u,
                                label: u,
                              }))}
                              isFullWidth
                            />
                          </div>
                        )}
                      </div>
                    </FormControl>
                  </FormRow>

                  {ingredientCalc !== null &&
                    (() => {
                      const yieldQty = selectedRecipe.yield_qty ?? 1;
                      const pcs = ingredientCalc.maxPossible * yieldQty;
                      const otherNeeded = computedRows
                        .filter((r) => r.item_id !== calcIngredientId)
                        .map((r) => ({
                          name: r.item_name,
                          qty: toDisplay(r.qty_per_batch * ingredientCalc.maxPossible, r.recipe_unit, r.displayUnit),
                          unit: r.displayUnit,
                        }));
                      return (
                        <Banner
                          variant={ingredientCalc.limitingIngredient ? "warning" : "success"}
                          title={`${formatNum(calcQtyNum)} ${calcUnit} ${calcIngredientRow?.item_name} → ${formatNum(pcs)} ${yieldUnit}`}
                        >
                          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-1)" }}>
                            {otherNeeded.length > 0 && pcs > 0 && (
                              <>
                                <Text as="p" size="body-small">
                                  For {formatNum(pcs)} {yieldUnit}, you need:
                                </Text>
                                {otherNeeded.map((o) => (
                                  <Text key={o.name} as="p" size="body-small">
                                    · {formatNum(o.qty)} {o.unit} {o.name}
                                  </Text>
                                ))}
                              </>
                            )}
                            <Text as="p" size="body-small">
                              {ingredientCalc.limitingIngredient
                                ? `Limited by ${ingredientCalc.limitingIngredient.name} — max ${formatNum(
                                    ingredientCalc.limitingIngredient.maxPreps * yieldQty,
                                  )} ${yieldUnit} possible`
                                : "All ingredients available"}
                            </Text>
                          </div>
                        </Banner>
                      );
                    })()}
                </>
              )}
            </>
          )}

          <FormControl label="Notes" htmlFor="notes" maxLength={NOTES_MAX} valueLength={notes.length}>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={NOTES_MAX}
              isFullWidth
            />
          </FormControl>
        </FormSection>
      </div>

      {/* Ingredients table — shown as soon as a recipe is selected */}
      {selectedRecipe && computedRows.length > 0 && (
        <FormSection title="Ingredients">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
                <TableHeaderCell>Ingredient</TableHeaderCell>
                <TableHeaderCell align="right">Per prep</TableHeaderCell>
                <TableHeaderCell align="right">Needed</TableHeaderCell>
                <TableHeaderCell align="right">Available</TableHeaderCell>
                <TableHeaderCell>Stock</TableHeaderCell>
                <TableHeaderCell aria-label="Units" />
              </TableRow>
            </TableHead>
            <TableBody>
              {computedRows.map((row, idx) => {
                const du = row.displayUnit;
                const fmt = (val: number) => formatNum(toDisplay(val, row.recipe_unit, du));
                return (
                  <TableRow key={row.item_id}>
                    <TableCell align="right" className="pxl-datatable__index">
                      <Muted>{idx + 1}</Muted>
                    </TableCell>
                    <TableCell>{row.item_name}</TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {formatNum(toDisplay(row.qty_per_batch, row.recipe_unit, du))} {du}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {row.needed !== null ? `${fmt(row.needed)} ${du}` : <Muted>—</Muted>}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {fmt(row.available_in_recipe_unit)} {du}
                    </TableCell>
                    <TableCell>
                      {validBatches ? (
                        <Badge color={badgeColor(row.sufficient ? "sufficient" : "insufficient")}>
                          {row.sufficient ? "Sufficient" : "Insufficient"}
                        </Badge>
                      ) : (
                        <Muted>—</Muted>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {row.compatUnits.length > 1 && (
                        <RowActions
                          label={`Units for ${row.item_name}`}
                          groups={[
                            row.compatUnits.map((u) => ({
                              label: u === du ? `View in ${u} (current)` : `View in ${u}`,
                              onClick: () => setRowDisplayUnit(row.item_id, u),
                            })),
                          ]}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {validBatches && (
            <Text
              as="p"
              size="body"
              style={{
                color: insufficientCount === 0 ? "var(--mp-colors-text-success)" : "var(--mp-colors-text-danger)",
              }}
            >
              {insufficientCount === 0
                ? "All ingredients available"
                : `${insufficientCount} ingredient${insufficientCount > 1 ? "s" : ""} insufficient`}
            </Text>
          )}
        </FormSection>
      )}

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.push("/prep-orders")}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          Save
        </Button>
      </FormActions>
    </FormLayout>
  );
}
