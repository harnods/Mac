"use client";
import { StationCombobox } from "@/components/inventory/station-combobox";
import type { Station } from "@/lib/stations";

import { useRef, useState, useTransition, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AssignDrawer,
  Autocomplete,
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Icon,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Toggle,
  Tooltip,
  toast,
  type AssignItem,
} from "@/pixel";
import { CircleMinus, GripVertical, Plus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { compatibleUnits, convert, convertByPieceWeight, formatNum, parseDecimal } from "@/lib/units";
import { UNITS } from "@/lib/units";
import { createRecipe, updateRecipe } from "@/app/actions/recipes";
import { createItem } from "@/app/actions/inventory";
import { QuickCreateItemDialog } from "./quick-create-item-dialog";
import { SearchPicker } from "./search-picker";
import type { Item, Recipe, RecipeItemWithItem, UnitCode } from "@/lib/supabase/types";
import type { RecipeVariantChoices } from "@/lib/recipe-outputs-server";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Substitute = {
  item_id: string;
  quantity: string;
  unit: string;
};

type IngredientRow = {
  key: string;
  item_id: string | null;
  quantity: string;
  unit: UnitCode | null;
  substitutes: Substitute[];
};

type PickItem = Pick<Item, "id" | "name" | "unit" | "type">;

const TYPE_LABEL: Record<string, string> = {
  ingredient: "Ingredient",
  supply: "Asset",
  prep_item: "Prep item",
  product: "Product",
};

const secondary: CSSProperties = { color: "var(--mp-colors-text-secondary)" };
// Ingredient table: Qty and Unit stay narrow (cell padding included), the name takes the rest.
const QTY_COL = "calc(var(--mp-sizes-22) + var(--mp-spacing-8))";
const UNIT_COL = "calc(var(--mp-sizes-22) + var(--mp-spacing-10))";

function newRow(): IngredientRow {
  return { key: crypto.randomUUID(), item_id: null, quantity: "", unit: null, substitutes: [] };
}

/** A product recipe a new variant recipe starts from. */
export type RecipeTemplate = {
  yield_qty: number;
  station: string | null;
  weight_per_pcs: number | null;
  weight_unit: string | null;
  recipe_items: RecipeItemWithItem[];
};

function newSub(item: Pick<Item, "id" | "unit">): Substitute {
  return { item_id: item.id, quantity: "1", unit: item.unit };
}

export function RecipeForm({
  items,
  products,
  recipe,
  recipeItems,
  units: initialUnits = [],
  initialProductId,
  initialRecipeType,
  initialVariantId,
  variantChoices = {},
  template,
  stations,
}: {
  items: PickItem[];
  products: PickItem[];
  recipe?: Recipe & { unit?: string | null };
  recipeItems?: RecipeItemWithItem[];
  units?: string[];
  initialProductId?: string;
  initialRecipeType?: "wip" | "product";
  /** A new recipe for this variant of the initial product. */
  initialVariantId?: string;
  /** Per product with variants: whether its product recipe is free, and its variants still without a recipe. */
  variantChoices?: RecipeVariantChoices;
  /** A new variant recipe starts as a copy of the product's recipe. */
  template?: RecipeTemplate;
  /** The stations this role may use. */
  stations: Station[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const isEdit = !!recipe;

  // Prefer the stored recipe_type column; fall back to heuristics for old records.
  const storedType = (recipe as (typeof recipe & { recipe_type?: string }) | undefined)?.recipe_type;
  const linkedProductType = recipe?.product_id
    ? products.find((p) => p.id === recipe.product_id)?.type
    : undefined;
  const hasPrepItemIngredient = recipeItems?.some(
    (ri) => items.find((i) => i.id === ri.item_id)?.type === "prep_item"
  );

  const initialType: "wip" | "product" =
    storedType === "wip" || storedType === "product" ? storedType
    : linkedProductType === "prep_item" ? "wip"
    : linkedProductType === "product"   ? "product"
    : hasPrepItemIngredient             ? "product"
    : recipe?.product_id                ? "product"
    : "wip";

  const [station, setStation] = useState<string>(
    recipe?.station ?? template?.station ?? (stations.length === 1 ? stations[0].code : ""),
  );
  const [productId, setProductId] = useState<string | null>(recipe?.product_id ?? initialProductId ?? null);
  // A recipe for one variant of the product (Iced, Large); null is the product's own recipe.
  const [variantId, setVariantId] = useState<string | null>(
    (recipe as (Recipe & { variant_id?: string | null }) | undefined)?.variant_id ?? initialVariantId ?? null,
  );
  const [yieldQty, setYieldQty] = useState(String(recipe?.yield_qty ?? template?.yield_qty ?? 1));
  // A new recipe yields in the item's own unit (a prep item stocked in ml yields in ml).
  const [yieldUnit, setYieldUnit] = useState<string>(
    recipe?.unit ?? products.find((p) => p.id === (recipe?.product_id ?? initialProductId))?.unit ?? "pcs",
  );
  const [units] = useState(initialUnits);
  const [productOpen, setProductOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [creatingOutput, startCreateOutput] = useTransition();
  const [extraOutputItems, setExtraOutputItems] = useState<PickItem[]>([]);
  const [extraIngredientItems, setExtraIngredientItems] = useState<PickItem[]>([]);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [quickCreateName, setQuickCreateName] = useState("");
  const [quickCreateRowKey, setQuickCreateRowKey] = useState<string | null>(null);
  const [quickCreateMode, setQuickCreateMode] = useState<"ingredient" | "substitute">("ingredient");
  const [errors, setErrors] = useState<{ output?: string; yield?: string; items?: string; weight?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Weight per pcs (optional)
  const weightSource = (recipe ?? template) as { weight_per_pcs?: number | null; weight_unit?: string | null } | undefined;
  const [weightPerPcs, setWeightPerPcs] = useState(weightSource?.weight_per_pcs ? String(weightSource.weight_per_pcs) : "");
  const [weightUnit, setWeightUnit] = useState<string>(weightSource?.weight_unit ?? "g");
  // Piece weight: on when a weighed yield is stocked in pieces, or the other way around.
  const [pieceWeightOn, setPieceWeightOn] = useState(!!weightSource?.weight_per_pcs);

  // Products and prep items alike: the recipe's type follows the item it makes.
  const filteredOutputItems = [...products, ...extraOutputItems];
  const selectedOutputItem = filteredOutputItems.find((p) => p.id === productId);
  const recipeType: "wip" | "product" = selectedOutputItem
    ? selectedOutputItem.type === "product" ? "product" : "wip"
    : initialRecipeType ?? initialType;
  // The selected product's variants a recipe can still be made for.
  const choices = recipeType === "product" && productId ? variantChoices[productId] : undefined;
  const variantOptions = choices
    ? [
        ...(choices.baseFree ? [{ value: "", label: "All variants" }] : []),
        ...choices.variants.map((v) => ({ value: v.id, label: v.name })),
      ]
    : [];
  const variantLabel = variantId ? choices?.variants.find((v) => v.id === variantId)?.name : undefined;
  // "Americano - Iced, Large" for a variant's own recipe.
  const name = selectedOutputItem ? (variantLabel ? `${selectedOutputItem.name} - ${variantLabel}` : selectedOutputItem.name) : "";
  // WIP yield unit must be compatible with the produced item's own unit
  // (e.g. an ml-based prep item can only yield in ml/l, never g/kg) — a
  // mismatch here silently breaks that prep item's cost-per-unit math.
  // A prep item just made here has no unit of its own yet: any unit, and it takes the yield unit.
  const isNewOutput = !!productId && extraOutputItems.some((p) => p.id === productId);
  const yieldUnitOptions = selectedOutputItem && !isNewOutput ? compatibleUnits(selectedOutputItem.unit) : units;

  function handleQuickAddOutputItem(raw: string) {
    const itemName = raw.trim();
    if (!itemName || creatingOutput) return;
    // Only a prep item is made here; a product is made in Products first (price, category, variants).
    const itemType = "prep_item";
    startCreateOutput(async () => {
      const res = await createItem({ name: itemName, category_id: null, unit: "pcs", type: itemType });
      if (!res.ok) { setErrors((e) => ({ ...e, output: res.error })); return; }
      const newItem: PickItem = { id: res.id!, name: itemName, unit: "pcs", type: itemType };
      setExtraOutputItems((prev) => [...prev, newItem]);
      setProductId(res.id!);
      setErrors((e) => ({ ...e, output: undefined }));
      setYieldUnit("pcs");
      setProductSearch("");
      setProductOpen(false);
      toast.success(`${itemName} created`);
    });
  }
  const filteredIngredients = [...items, ...extraIngredientItems].filter((i) => {
    // An item can never be an ingredient of its own recipe.
    if (productId && i.id === productId) return false;
    // A prep-item recipe can use raw ingredients AND other prep items.
    if (recipeType === "wip") return i.type === "ingredient" || i.type === "prep_item";
    return true;
  });
  const allowedIngredientTypes: Array<"ingredient" | "supply" | "prep_item"> =
    recipeType === "wip" ? ["ingredient", "prep_item"] : ["ingredient", "supply", "prep_item"];

  const [rows, setRows] = useState<IngredientRow[]>(() => {
    const startItems = recipeItems ?? template?.recipe_items;
    if (startItems && startItems.length > 0) {
      return [
        ...startItems.map((ri) => ({
          key: crypto.randomUUID(),
          item_id: ri.item_id,
          quantity: String(ri.quantity),
          unit: ri.unit,
          substitutes: (ri as typeof ri & { substitutes?: { item_id: string; quantity: number; unit: string | null }[] })
            .substitutes?.map((s) => ({ item_id: s.item_id, quantity: String(s.quantity ?? 1), unit: s.unit ?? "" })) ?? [],
        })),
      ];
    }
    return [];
  });

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function updateRow(key: string, patch: Partial<IngredientRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  // Ingredients are picked in the assign drawer: kept ones keep their qty, new ones start empty.
  const [pickOpen, setPickOpen] = useState(false);
  function applyPicked(ids: string[], quantities: Record<string, string>, pickedUnits: Record<string, string>) {
    setRows((prev) =>
      ids.map((id) => {
        const qty = quantities[id] ?? "";
        const unit = (pickedUnits[id] || null) as UnitCode | null;
        const kept = prev.find((r) => r.item_id === id);
        if (kept) return { ...kept, quantity: qty, unit: unit ?? kept.unit };
        const it = filteredIngredients.find((i) => i.id === id);
        return { ...newRow(), item_id: id, quantity: qty, unit: unit ?? (it?.unit as UnitCode) ?? null };
      }),
    );
    setErrors((e) => ({ ...e, items: undefined }));
  }
  // A name not in the list: create it (dialog), then it joins the drawer's selection.
  const createResolve = useRef<((item: AssignItem | null) => void) | null>(null);
  function createFromDrawer(n: string): Promise<AssignItem | null> {
    setQuickCreateMode("ingredient");
    setQuickCreateName(n);
    setQuickCreateRowKey(null);
    setQuickCreateOpen(true);
    return new Promise((resolve) => {
      createResolve.current = resolve;
    });
  }

  // DnD setup
  const sensors = useSensors(useSensor(PointerSensor));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setRows((prev) => {
        const oldIdx = prev.findIndex((r) => r.key === active.id);
        const newIdx = prev.findIndex((r) => r.key === over.id);
        return arrayMove(prev, oldIdx, newIdx);
      });
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    // rule/btn-no-disabled-validation: Save stays clickable; say why inline.
    const nextErrors: typeof errors = {};
    if (!productId) nextErrors.output = "Choose what this recipe makes.";
    const yieldNum = parseDecimal(yieldQty);
    if (productId && !(yieldNum > 0)) nextErrors.yield = "Enter a yield greater than 0.";
    if (rows.length === 0) nextErrors.items = "Select at least one ingredient.";
    else if (rows.some((r) => !(parseDecimal(r.quantity) > 0) || !r.unit)) nextErrors.items = "Fill in the quantity of every ingredient.";
    const weightNum = pieceWeightOn ? parseDecimal(weightPerPcs) : NaN;
    if (pieceWeightOn && !(weightNum > 0)) nextErrors.weight = `You must fill in the weight of 1 ${countUnit}`;
    setErrors(nextErrors);
    if (nextErrors.output || nextErrors.yield || nextErrors.items || nextErrors.weight) return;

    const payload = {
      name,
      recipe_type: recipeType,
      station: station || null,
      product_id: productId ?? null,
      variant_id: recipeType === "product" && productId && variantLabel ? variantId : null,
      yield_qty: yieldNum,
      unit: recipeType === "wip" ? yieldUnit : null,
      // A prep item made in this form takes the yield unit as its own.
      output_unit: recipeType === "wip" && isNewOutput ? yieldUnit : null,
      weight_per_pcs: !isNaN(weightNum) && weightNum > 0 ? weightNum : null,
      weight_unit: !isNaN(weightNum) && weightNum > 0 ? weightUnit : null,
      items: rows
        .filter((r) => r.item_id && r.quantity && r.unit)
        .map((r) => ({
          item_id: r.item_id!,
          quantity: r.quantity,
          unit: r.unit!,
          substitutes: r.substitutes.filter((s) => s.item_id && s.quantity && s.unit),
        })),
    };
    setServerError(null);
    start(async () => {
      const res = isEdit
        ? await updateRecipe(recipe!.id, payload)
        : await createRecipe(payload);
      if (!res.ok) { setServerError(res.error); return; }
      toast.success(isEdit ? "Changes saved" : "Recipe created");
      router.push(isEdit ? `/recipes/${recipe!.id}` : "/recipes");
      router.refresh();
    });
  }

  // Piece weight: the counted side is the yield unit, unless the yield is weighed
  // (then it is the item's stock unit): "Weight of 1 pcs".
  const effectiveYieldUnit = recipeType === "wip" ? yieldUnit : (selectedOutputItem?.unit ?? "pcs");
  const isWeighed = (u: string) => u === weightUnit || convert(1, u as UnitCode, weightUnit as UnitCode) != null;
  const countUnit = isWeighed(effectiveYieldUnit) ? (selectedOutputItem?.unit ?? "pcs") : effectiveYieldUnit;
  const stockUnit = selectedOutputItem?.unit ?? countUnit;
  const yieldInStock =
    effectiveYieldUnit === stockUnit
      ? null
      : convertByPieceWeight(parseDecimal(yieldQty), effectiveYieldUnit as UnitCode, stockUnit as UnitCode, parseDecimal(weightPerPcs), weightUnit as UnitCode);

  return (
    <FormLayout onSubmit={submit}>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Recipe info">

        {/* Output item — this item's name becomes the recipe's name */}
        <FormControl
          label="Recipe for"
          htmlFor="recipe-output"
          helpText={errors.output ? undefined : "The product or prep item this recipe makes. Its name becomes the recipe's name."}
          isRequired
          isInvalid={!!errors.output}
          errorMessage={errors.output}
        >
          <SearchPicker
            id="recipe-output"
            isOpen={productOpen}
            onOpenChange={setProductOpen}
            valueLabel={selectedOutputItem?.name}
            placeholder="Select item"
            searchLabel="Search an item or create a prep item"
            query={productSearch}
            onQueryChange={setProductSearch}
            isInvalid={!!errors.output}
            isSelected={(v) => v === productId}
            // Products first, then prep items, each under its section title.
            options={[
              ...filteredOutputItems.filter((p) => p.type === "product").map((p) => ({ value: p.id, label: p.name, group: "Product" })),
              ...filteredOutputItems.filter((p) => p.type !== "product").map((p) => ({ value: p.id, label: p.name, group: "Prep item" })),
            ]}
            onPick={(id) => {
              const p = filteredOutputItems.find((x) => x.id === id);
              setProductId(id);
              // Its product recipe when that is free, else its first variant without a recipe.
              const c = p?.type === "product" ? variantChoices[id] : undefined;
              setVariantId(c && !c.baseFree ? (c.variants[0]?.id ?? null) : null);
              setErrors((e) => ({ ...e, output: undefined }));
              if (p?.type === "prep_item") setYieldUnit(p.unit || "pcs");
              setProductSearch("");
              setProductOpen(false);
            }}
            // Only a prep item is made here; a product is made in Products first.
            onCreate={handleQuickAddOutputItem}
            createLabel={(n) => (creatingOutput ? "Creating…" : `Create prep item "${n}"`)}
          />
        </FormControl>

        {/* A product with variants: the recipe is for all of them, or one has its own. */}
        {variantOptions.length > 0 && (
          <FormRow>
            <FormControl
              label="Variant"
              htmlFor="recipe-variant"
              helpText={variantId ? undefined : "Variants without their own recipe use this one."}
            >
              <Select
                id="recipe-variant"
                isFullWidth
                value={variantId ?? ""}
                onChange={(e) => setVariantId(e.target.value || null)}
                options={variantOptions}
              />
            </FormControl>
          </FormRow>
        )}

        {/* Which station makes this recipe (order pipeline, role scope). */}
        <FormControl label="Station" htmlFor="recipe-station">
          <StationCombobox
            id="recipe-station"
            stations={stations}
            value={station || null}
            onChange={(v) => setStation(v ?? "")}
            isClearable
          />
        </FormControl>

        {/* Yield — WIP: qty + unit picker; Product: qty + the product's unit */}
        {productId && (
          recipeType === "wip" ? (
            <FormRow>
              <FormControl
                label="Yield per prep"
                htmlFor="recipe-yield"
                isRequired
                isInvalid={!!errors.yield}
                errorMessage={errors.yield}
              >
                <Input
                  id="recipe-yield"
                  isFullWidth
                  inputMode="decimal"
                  isInvalid={!!errors.yield}
                  value={yieldQty}
                  onChange={(e) => setYieldQty(cleanDecimal(e.target.value))}
                />
              </FormControl>
              <FormControl label="Yield unit" htmlFor="recipe-yield-unit">
                <Select
                  id="recipe-yield-unit"
                  isFullWidth
                  value={yieldUnit}
                  onChange={(e) => setYieldUnit(e.target.value)}
                  options={[
                    ...yieldUnitOptions.map((u) => ({ value: u, label: u })),
                    ...(yieldUnit && !yieldUnitOptions.includes(yieldUnit as UnitCode)
                      ? [{ value: yieldUnit, label: yieldUnit }]
                      : []),
                  ]}
                />
              </FormControl>
            </FormRow>
          ) : (
            <FormControl
              label="Yield per prep"
              htmlFor="recipe-yield"
              isRequired
              isInvalid={!!errors.yield}
              errorMessage={errors.yield}
            >
              <Input
                id="recipe-yield"
                isFullWidth
                inputMode="decimal"
                isInvalid={!!errors.yield}
                value={yieldQty}
                onChange={(e) => setYieldQty(cleanDecimal(e.target.value))}
                suffix={selectedOutputItem?.unit ?? "pcs"}
              />
            </FormControl>
          )
        )}

        {productId && (
          <Toggle
            id="recipe-piece-weight"
            checked={pieceWeightOn}
            onChange={(e) => {
              setPieceWeightOn(e.target.checked);
              setErrors((x) => ({ ...x, weight: undefined }));
            }}
            label="Piece weight"
            description="Turn on when the result is weighed but stocked in pieces, or the other way around, such as 1 pcs of tamago = 210 g. A prep order then adds the right stock."
          />
        )}
        {productId && pieceWeightOn && (
          <FormRow>
            <FormControl
              label={`Weight of 1 ${countUnit}`}
              htmlFor="recipe-weight"
              isRequired
              isInvalid={!!errors.weight}
              errorMessage={errors.weight}
              helpText={!errors.weight && yieldInStock != null && isFinite(yieldInStock) ? `Yield = ${formatNum(yieldInStock)} ${stockUnit} in stock` : undefined}
            >
              <Input
                id="recipe-weight"
                isFullWidth
                inputMode="decimal"
                isInvalid={!!errors.weight}
                value={weightPerPcs}
                onChange={(e) => setWeightPerPcs(cleanDecimal(e.target.value))}
              />
            </FormControl>
            <FormControl label="Weight unit">
              <Autocomplete
                aria-label="Weight unit"
                isFullWidth
                value={weightUnit}
                onChange={(v) => setWeightUnit(v ?? "g")}
                options={units.map((u) => ({ value: u, label: u }))}
                emptyText="No units found"
              />
            </FormControl>
          </FormRow>
        )}
      </FormSection>

      <FormSection title="Ingredients">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          {rows.length > 0 && (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <Table aria-label="Ingredients" boxed>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell aria-label="Order" style={{ width: "1%", paddingLeft: "var(--mp-spacing-2)", paddingRight: 0 }} />
                    {/* The name takes the room; Qty and Unit stay narrow. */}
                    <TableHeaderCell style={{ paddingLeft: "var(--mp-spacing-2)", width: "100%" }}>Ingredient</TableHeaderCell>
                    <TableHeaderCell style={{ minWidth: QTY_COL, width: QTY_COL }}>Qty</TableHeaderCell>
                    <TableHeaderCell style={{ minWidth: UNIT_COL, width: UNIT_COL }}>Unit</TableHeaderCell>
                    <TableHeaderCell aria-label="Remove" style={{ width: "1%" }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
                    {rows.map((row) => (
                      <IngredientRowField
                        key={row.key}
                        id={row.key}
                        row={row}
                        items={filteredIngredients}
                        isInvalid={!!errors.items}
                        onQtyChange={(qty) => updateRow(row.key, { quantity: qty })}
                        onUnitChange={(unit) => updateRow(row.key, { unit })}
                        onSubstitutesChange={(subs) => updateRow(row.key, { substitutes: subs })}
                        onRemove={() => removeRow(row.key)}
                        onQuickCreateSub={(n) => {
                          setQuickCreateMode("substitute");
                          setQuickCreateName(n);
                          setQuickCreateRowKey(row.key);
                          setQuickCreateOpen(true);
                        }}
                      />
                    ))}
                  </SortableContext>
                </TableBody>
              </Table>
            </DndContext>
          )}
          {errors.items && (
            <Text size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
              {errors.items}
            </Text>
          )}
          <div>
            <Button
              type="button"
              variant="secondary"
              leftIcon={<Plus size={20} aria-hidden="true" />}
              onClick={() => setPickOpen(true)}
            >
              Select item
            </Button>
          </div>
        </div>
      </FormSection>

      <AssignDrawer
        isOpen={pickOpen}
        onClose={() => setPickOpen(false)}
        title="Select ingredients"
        question={`What goes into ${name || "this recipe"}?`}
        items={filteredIngredients.map((i) => ({ id: i.id, name: i.name, description: `${TYPE_LABEL[i.type] ?? i.type} · ${i.unit}` }))}
        value={rows.map((r) => r.item_id).filter((x): x is string => !!x)}
        onConfirm={applyPicked}
        availableTitle="Items"
        assignedTitle="Ingredients"
        confirmLabel="Save"
        searchLabel="Search items"
        showAvatar={false}
        onCreate={createFromDrawer}
        // The quantity is typed right there, in the row's unit (the item's own for a new one).
        quantity={{
          initial: Object.fromEntries(rows.filter((r) => r.item_id).map((r) => [r.item_id!, r.quantity])),
          unit: (it) => rows.find((r) => r.item_id === it.id)?.unit ?? [...items, ...extraIngredientItems].find((i) => i.id === it.id)?.unit ?? "",
          // Same choice as the table: the units the item converts to (g, kg).
          units: (it) => {
            const base = [...items, ...extraIngredientItems].find((i) => i.id === it.id)?.unit;
            return base ? compatibleUnits(base) : [];
          },
          unitLabel: (u) => UNITS.find((x) => x.code === u)?.label ?? u,
          clean: cleanDecimal,
        }}
      />

      <QuickCreateItemDialog
        open={quickCreateOpen}
        onOpenChange={(o) => {
          setQuickCreateOpen(o);
          // Closed without creating: the drawer gets nothing.
          if (!o && createResolve.current) {
            createResolve.current(null);
            createResolve.current = null;
          }
        }}
        initialName={quickCreateName}
        allowedTypes={allowedIngredientTypes}
        units={units}
        onCreated={(newItem) => {
          setExtraIngredientItems((prev) => [...prev, newItem]);
          if (createResolve.current) {
            createResolve.current({ id: newItem.id, name: newItem.name, description: `${TYPE_LABEL[newItem.type] ?? newItem.type} · ${newItem.unit}` });
            createResolve.current = null;
            return;
          }
          if (quickCreateRowKey) {
            if (quickCreateMode === "substitute") {
              setRows((prev) =>
                prev.map((r) =>
                  r.key === quickCreateRowKey
                    ? { ...r, substitutes: [...r.substitutes, newSub(newItem)] }
                    : r
                )
              );
            } else {
              updateRow(quickCreateRowKey, { item_id: newItem.id, unit: newItem.unit as UnitCode });
            }
          }
        }}
      />

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          {isEdit ? "Save changes" : "Save"}
        </Button>
      </FormActions>
    </FormLayout>
  );
}

/** One ingredient in the table: its name (and substitutes), quantity, unit. */
function IngredientRowField({
  id,
  row,
  items,
  isInvalid,
  onQtyChange,
  onUnitChange,
  onSubstitutesChange,
  onRemove,
  onQuickCreateSub,
}: {
  id: string;
  row: IngredientRow;
  items: PickItem[];
  isInvalid: boolean;
  onQtyChange: (qty: string) => void;
  onUnitChange: (unit: UnitCode) => void;
  onSubstitutesChange: (substitutes: Substitute[]) => void;
  onRemove: () => void;
  onQuickCreateSub: (name: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: "relative",
  };

  const selectedItem = items.find((i) => i.id === row.item_id) ?? null;
  const name = selectedItem?.name ?? "Item";
  const units = selectedItem ? compatibleUnits(selectedItem.unit) : row.unit ? [row.unit] : [];

  // Substitutes
  const [subOpen, setSubOpen] = useState(false);
  const [subSearch, setSubSearch] = useState("");
  const subCandidates = items.filter(
    (i) => i.id !== row.item_id && !row.substitutes.some((s) => s.item_id === i.id)
  );
  function addSub(item: Pick<Item, "id" | "unit">) {
    onSubstitutesChange([...row.substitutes, newSub(item)]);
    setSubSearch("");
    setSubOpen(false);
  }
  function removeSub(itemId: string) {
    onSubstitutesChange(row.substitutes.filter((s) => s.item_id !== itemId));
  }
  function updateSub(itemId: string, patch: Partial<Substitute>) {
    onSubstitutesChange(row.substitutes.map((s) => s.item_id === itemId ? { ...s, ...patch } : s));
  }

  // Every cell sits at the top, level with the ingredient's name.
  const cellPad: CSSProperties = { paddingTop: "var(--mp-spacing-2)", paddingBottom: "var(--mp-spacing-2)", verticalAlign: "top" };
  // The ingredient, its substitutes and "Add substitute" read as one block: no lines between them.
  const joined: CSSProperties = { ...cellPad, borderBottom: "none" };
  const nameCell: CSSProperties = { paddingLeft: "var(--mp-spacing-2)" };
  const handleCell: CSSProperties = { paddingLeft: "var(--mp-spacing-2)", paddingRight: 0 };
  const lineHeight: CSSProperties = { minHeight: "var(--mp-sizes-9)", display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" };

  return (
    <>
      <TableRow ref={setNodeRef} style={style}>
        {/* A narrow handle column: no more room than the handle needs. */}
        <TableCell style={{ ...joined, ...handleCell }}>
          <Tooltip content="Drag to reorder">
            <Button
              type="button"
              variant="ghost"
              iconOnly
              aria-label={`Drag ${name} to reorder`}
              style={{ cursor: "grab", touchAction: "none" }}
              {...attributes}
              {...listeners}
              tabIndex={-1}
            >
              <Icon size="sm">
                <GripVertical />
              </Icon>
            </Button>
          </Tooltip>
        </TableCell>
        <TableCell style={{ ...joined, ...nameCell }}>
          <div style={lineHeight}>
            <Text as="span" size="body">{name}</Text>
            {selectedItem && (
              <Text as="span" size="body-small" style={secondary}>
                {TYPE_LABEL[selectedItem.type] ?? selectedItem.type}
              </Text>
            )}
          </div>
        </TableCell>
        <TableCell style={joined}>
          <Input
            aria-label={`Quantity of ${name}`}
            isFullWidth
            inputMode="decimal"
            isInvalid={isInvalid && !(parseDecimal(row.quantity) > 0)}
            value={row.quantity}
            onChange={(e) => onQtyChange(cleanDecimal(e.target.value))}
          />
        </TableCell>
        <TableCell style={joined}>
          <Select
            aria-label={`Unit of ${name}`}
            isFullWidth
            placeholder="Unit"
            value={row.unit ?? ""}
            onChange={(e) => onUnitChange(e.target.value as UnitCode)}
            options={units.map((u) => ({ value: u, label: UNITS.find((x) => x.code === u)?.label ?? u }))}
          />
        </TableCell>
        <TableCell style={joined}>
          <Tooltip content="Remove ingredient">
            <Button type="button" variant="ghost" iconOnly aria-label={`Remove ${name}`} onClick={onRemove}>
              <Icon size="sm">
                <CircleMinus />
              </Icon>
            </Button>
          </Tooltip>
        </TableCell>
      </TableRow>

      {/* Substitutes: used when the ingredient runs out, each in the same Qty and Unit columns. */}
      {row.substitutes.map((sub) => {
        const subItem = items.find((i) => i.id === sub.item_id);
        const subName = subItem?.name ?? "item";
        const subUnits: string[] = subItem ? compatibleUnits(subItem.unit) : sub.unit ? [sub.unit] : [];
        const unitOptions = [
          ...subUnits.map((u) => ({ value: u, label: UNITS.find((x) => x.code === u)?.label ?? u })),
          ...(sub.unit && !subUnits.includes(sub.unit) ? [{ value: sub.unit, label: sub.unit }] : []),
        ];
        return (
          <TableRow key={sub.item_id} style={style}>
            <TableCell style={{ ...joined, ...handleCell }} />
            <TableCell style={{ ...joined, ...nameCell }}>
              <div style={lineHeight}>
                <Text as="span" size="body" style={secondary}>
                  or {subName}
                </Text>
              </div>
            </TableCell>
            <TableCell style={joined}>
              <Input
                aria-label={`Quantity of substitute ${subName}`}
                isFullWidth
                inputMode="decimal"
                value={sub.quantity}
                onChange={(e) => updateSub(sub.item_id, { quantity: cleanDecimal(e.target.value) })}
              />
            </TableCell>
            <TableCell style={joined}>
              <Select
                aria-label={`Unit of substitute ${subName}`}
                isFullWidth
                value={sub.unit}
                onChange={(e) => updateSub(sub.item_id, { unit: e.target.value })}
                options={unitOptions}
              />
            </TableCell>
            <TableCell style={joined}>
              <Tooltip content="Remove substitute">
                <Button type="button" variant="ghost" iconOnly aria-label={`Remove substitute ${subName}`} onClick={() => removeSub(sub.item_id)}>
                  <Icon size="sm">
                    <CircleMinus />
                  </Icon>
                </Button>
              </Tooltip>
            </TableCell>
          </TableRow>
        );
      })}

      <TableRow style={style}>
        <TableCell style={{ ...cellPad, ...handleCell, paddingTop: 0 }} />
        <TableCell colSpan={4} style={{ ...cellPad, ...nameCell, paddingTop: 0 }}>
          <SearchPicker
            isOpen={subOpen}
            onOpenChange={(o) => { setSubOpen(o); if (!o) setSubSearch(""); }}
            placeholder="Add substitute"
            searchLabel="Search or create an item"
            query={subSearch}
            onQueryChange={setSubSearch}
            options={subCandidates.map((i) => ({ value: i.id, label: i.name, meta: i.unit }))}
            onPick={(v) => {
              const it = subCandidates.find((i) => i.id === v);
              if (it) addSub(it);
            }}
            onCreate={(n) => { setSubOpen(false); setSubSearch(""); onQuickCreateSub(n); }}
            minWidth={224}
            trigger={
              <Button
                type="button"
                variant="textLink"
                aria-expanded={subOpen}
                onClick={() => { setSubOpen((o) => !o); setSubSearch(""); }}
              >
                Add substitute
              </Button>
            }
          />
        </TableCell>
      </TableRow>
    </>
  );
}
