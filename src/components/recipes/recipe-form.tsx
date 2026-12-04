"use client";
import { StationCombobox } from "@/components/inventory/station-combobox";
import type { Station } from "@/lib/stations";

import { useState, useTransition, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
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
  PopoverListItem,
  Radio,
  Select,
  Text,
  Tooltip,
  toast,
} from "@/pixel";
import { GripVertical, Trash2, X } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { compatibleUnits, convertToPieces, formatNum, parseDecimal } from "@/lib/units";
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

  const [recipeType, setRecipeType] = useState<"wip" | "product">(initialRecipeType ?? initialType);
  const [station, setStation] = useState<string>(
    recipe?.station ?? template?.station ?? (stations.length === 1 ? stations[0].code : ""),
  );
  const [productId, setProductId] = useState<string | null>(recipe?.product_id ?? initialProductId ?? null);
  // A recipe for one variant of the product (Iced, Large); null is the product's own recipe.
  const [variantId, setVariantId] = useState<string | null>(
    (recipe as (Recipe & { variant_id?: string | null }) | undefined)?.variant_id ?? initialVariantId ?? null,
  );
  const [yieldQty, setYieldQty] = useState(String(recipe?.yield_qty ?? template?.yield_qty ?? 1));
  const [yieldUnit, setYieldUnit] = useState<string>(recipe?.unit ?? "pcs");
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
  const [errors, setErrors] = useState<{ output?: string; yield?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // Weight per pcs (optional)
  const weightSource = (recipe ?? template) as { weight_per_pcs?: number | null; weight_unit?: string | null } | undefined;
  const [weightPerPcs, setWeightPerPcs] = useState(weightSource?.weight_per_pcs ? String(weightSource.weight_per_pcs) : "");
  const [weightUnit, setWeightUnit] = useState<string>(weightSource?.weight_unit ?? "g");

  const filteredOutputItems = [
    ...products.filter((p) => recipeType === "wip" ? p.type === "prep_item" : p.type === "product"),
    ...extraOutputItems.filter((p) => recipeType === "wip" ? p.type === "prep_item" : p.type === "product"),
  ];
  const selectedOutputItem = filteredOutputItems.find((p) => p.id === productId);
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
    if (recipeType !== "wip") return;
    const itemType = "prep_item";
    startCreateOutput(async () => {
      const res = await createItem({ name: itemName, category_id: null, unit: "pcs", type: itemType });
      if (!res.ok) { setErrors((e) => ({ ...e, output: res.error })); return; }
      const newItem: PickItem = { id: res.id!, name: itemName, unit: "pcs", type: itemType };
      setExtraOutputItems((prev) => [...prev, newItem]);
      setProductId(res.id!);
      setErrors((e) => ({ ...e, output: undefined }));
      if (recipeType === "wip") setYieldUnit("pcs");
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
          key: ri.id,
          item_id: ri.item_id,
          quantity: String(ri.quantity),
          unit: ri.unit,
          substitutes: (ri as typeof ri & { substitutes?: { item_id: string; quantity: number; unit: string | null }[] })
            .substitutes?.map((s) => ({ item_id: s.item_id, quantity: String(s.quantity ?? 1), unit: s.unit ?? "" })) ?? [],
        })),
        newRow(),
      ];
    }
    return [newRow()];
  });

  function removeRow(key: string) {
    setRows((prev) => {
      const filtered = prev.filter((r) => r.key !== key);
      // Always keep at least one row (trailing empty row)
      if (filtered.length === 0) return [newRow()];
      return filtered;
    });
  }

  function updateRow(key: string, patch: Partial<IngredientRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function handleMultiItemSelect(key: string, itemIds: string[]) {
    if (itemIds.length === 0) return;
    // Filter out items already used in other rows
    const otherUsed = new Set(rows.filter((r) => r.key !== key && r.item_id).map((r) => r.item_id!));
    const filtered = itemIds.filter((id) => !otherUsed.has(id));
    if (filtered.length === 0) return;
    const [first, ...rest] = filtered;
    // Set first item on current row
    const firstItem = filteredIngredients.find((i) => i.id === first);
    updateRow(key, { item_id: first, unit: firstItem?.unit ?? null });
    // Add new rows for remaining items
    if (rest.length > 0) {
      setRows((prev) => {
        const idx = prev.findIndex((r) => r.key === key);
        const newRows = rest.map((id) => {
          const it = filteredIngredients.find((i) => i.id === id);
          return { ...newRow(), item_id: id, unit: it?.unit ?? null } as IngredientRow;
        });
        const updated = [...prev.slice(0, idx + 1), ...newRows, ...prev.slice(idx + 1)];
        // Ensure there's always a trailing empty row
        const last = updated[updated.length - 1];
        if (last.item_id) updated.push(newRow());
        return updated;
      });
    } else {
      // Single item, still ensure trailing empty row
      setRows((prev) => {
        const last = prev[prev.length - 1];
        if (last.item_id) return [...prev, newRow()];
        return prev;
      });
    }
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

  function changeRecipeType(t: "wip" | "product") {
    setRecipeType(t);
    setProductId(null);
    setVariantId(null);
    setYieldQty("1");
    setProductSearch("");
    setExtraOutputItems([]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    // rule/btn-no-disabled-validation: Save stays clickable; say why inline.
    const nextErrors: typeof errors = {};
    if (!productId) nextErrors.output = "Choose what this recipe makes.";
    const yieldNum = parseDecimal(yieldQty);
    if (productId && !(yieldNum > 0)) nextErrors.yield = "Enter a yield greater than 0.";
    setErrors(nextErrors);
    if (nextErrors.output || nextErrors.yield) return;

    const weightNum = parseDecimal(weightPerPcs);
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

  const pcs = convertToPieces(parseDecimal(yieldQty), yieldUnit, parseDecimal(weightPerPcs), weightUnit);

  return (
    <FormLayout onSubmit={submit}>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Recipe info">
        <FormControl
          label="Recipe type"
          helpText={
            recipeType === "wip"
              ? "Recipe for a prep item — ingredients can be raw ingredients or other prep items; output is a prep item."
              : "Recipe for a finished product — ingredients can include prep items."
          }
        >
          <div style={{ display: "flex", gap: "var(--mp-spacing-5)", flexWrap: "wrap" }}>
            {(["wip", "product"] as const).map((t) => (
              <Radio
                key={t}
                name="recipeType"
                value={t}
                checked={recipeType === t}
                onChange={() => changeRecipeType(t)}
                label={t === "wip" ? "For prep item" : "Product"}
              />
            ))}
          </div>
        </FormControl>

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

        {/* Output item — this item's name becomes the recipe's name */}
        <FormControl
          label="What are you making this recipe for?"
          htmlFor="recipe-output"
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
            searchLabel={recipeType === "wip" ? "Search or create a prep item" : "Search products"}
            query={productSearch}
            onQueryChange={setProductSearch}
            isInvalid={!!errors.output}
            isSelected={(v) => v === productId}
            options={filteredOutputItems.map((p) => ({
              value: p.id,
              label: p.name,
              meta: p.type === "prep_item" ? "Prep item" : "Product",
            }))}
            leading={
              productId ? (
                <PopoverListItem
                  onClick={() => { setProductId(null); setVariantId(null); setYieldQty("1"); setProductSearch(""); setProductOpen(false); }}
                >
                  None
                </PopoverListItem>
              ) : undefined
            }
            onPick={(id) => {
              const p = filteredOutputItems.find((x) => x.id === id);
              setProductId(id);
              // Its product recipe when that is free, else its first variant without a recipe.
              const c = recipeType === "product" ? variantChoices[id] : undefined;
              setVariantId(c && !c.baseFree ? (c.variants[0]?.id ?? null) : null);
              setErrors((e) => ({ ...e, output: undefined }));
              if (recipeType === "wip" && p) setYieldUnit(p.unit || "pcs");
              setProductSearch("");
              setProductOpen(false);
            }}
            onCreate={recipeType === "wip" ? handleQuickAddOutputItem : undefined}
            emptyText={recipeType === "wip" ? undefined : "No products found. Add the product in Products first."}
            createLabel={(n) => (creatingOutput ? "Creating…" : `Create "${n}"`)}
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

        {/* Weight per pcs (optional) */}
        {productId && (
          <FormRow>
            <FormControl
              label="Weight per pcs"
              htmlFor="recipe-weight"
              helpText={pcs != null && isFinite(pcs) ? `= ${formatNum(pcs)} pcs` : undefined}
            >
              <Input
                id="recipe-weight"
                isFullWidth
                inputMode="decimal"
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
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              {rows.map((row, idx) => {
                const isTrailingEmpty = !row.item_id && idx === rows.length - 1;
                return (
                  <IngredientRowField
                    key={row.key}
                    id={row.key}
                    row={row}
                    index={idx}
                    items={filteredIngredients}
                    canDrag={!isTrailingEmpty}
                    onMultiItemSelect={(ids) => handleMultiItemSelect(row.key, ids)}
                    onQtyChange={(qty) => updateRow(row.key, { quantity: qty })}
                    onUnitChange={(unit) => updateRow(row.key, { unit })}
                    onSubstitutesChange={(subs) => updateRow(row.key, { substitutes: subs })}
                    onRemove={rows.length > 1 && !isTrailingEmpty ? () => removeRow(row.key) : undefined}
                    onQuickCreate={(n) => {
                      setQuickCreateMode("ingredient");
                      setQuickCreateName(n);
                      setQuickCreateRowKey(row.key);
                      setQuickCreateOpen(true);
                    }}
                    onQuickCreateSub={(n) => {
                      setQuickCreateMode("substitute");
                      setQuickCreateName(n);
                      setQuickCreateRowKey(row.key);
                      setQuickCreateOpen(true);
                    }}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      </FormSection>

      <QuickCreateItemDialog
        open={quickCreateOpen}
        onOpenChange={setQuickCreateOpen}
        initialName={quickCreateName}
        allowedTypes={allowedIngredientTypes}
        units={units}
        onCreated={(newItem) => {
          setExtraIngredientItems((prev) => [...prev, newItem]);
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

function IngredientRowField({
  id,
  row,
  index,
  items,
  canDrag,
  onMultiItemSelect,
  onQtyChange,
  onUnitChange,
  onSubstitutesChange,
  onRemove,
  onQuickCreate,
  onQuickCreateSub,
}: {
  id: string;
  row: IngredientRow;
  index: number;
  items: PickItem[];
  canDrag: boolean;
  onMultiItemSelect: (ids: string[]) => void;
  onQtyChange: (qty: string) => void;
  onUnitChange: (unit: UnitCode) => void;
  onSubstitutesChange: (substitutes: Substitute[]) => void;
  onRemove?: () => void;
  onQuickCreate: (name: string) => void;
  onQuickCreateSub: (name: string) => void;
}) {
  const [itemOpen, setItemOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    display: "flex",
    flexDirection: "column",
    gap: "var(--mp-spacing-2)",
  };

  const selectedItem = items.find((i) => i.id === row.item_id) ?? null;
  const units = selectedItem ? compatibleUnits(selectedItem.unit) : [];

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

  function handleOpenChange(open: boolean) {
    // Opening starts from the row's current item; closing without "Add" discards the picks.
    setPendingIds(open && row.item_id ? [row.item_id] : []);
    if (!open) setItemSearch("");
    setItemOpen(open);
  }

  function toggleItem(itemId: string) {
    setPendingIds((prev) =>
      prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]
    );
  }

  function confirmSelection() {
    if (pendingIds.length > 0) onMultiItemSelect(pendingIds);
    setPendingIds([]);
    setItemSearch("");
    setItemOpen(false);
  }

  return (
    <div ref={setNodeRef} style={style}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
        {/* Drag handle (kept in the layout, hidden on the trailing empty row) */}
        <span style={{ visibility: canDrag ? "visible" : "hidden", flexShrink: 0 }}>
          <Tooltip content="Drag to reorder">
            <Button
              type="button"
              variant="ghost"
              iconOnly
              aria-label="Drag to reorder"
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
        </span>

        <Text as="span" size="body" style={{ ...secondary, minWidth: "var(--mp-sizes-5)", textAlign: "right", flexShrink: 0 }}>
          {index + 1}.
        </Text>

        <div style={{ flex: 1, minWidth: 0 }}>
          <SearchPicker
            ariaLabel={`Ingredient ${index + 1}`}
            isOpen={itemOpen}
            onOpenChange={handleOpenChange}
            valueLabel={selectedItem?.name}
            placeholder="Select item"
            searchLabel="Search or create an item"
            query={itemSearch}
            onQueryChange={setItemSearch}
            options={items.map((it) => ({ value: it.id, label: it.name, meta: TYPE_LABEL[it.type] ?? it.type }))}
            isSelected={(v) => pendingIds.includes(v)}
            onPick={toggleItem}
            onCreate={(n) => {
              handleOpenChange(false);
              onQuickCreate(n);
            }}
            footer={
              <Button type="button" onClick={confirmSelection}>
                {pendingIds.length > 0
                  ? `Add ${pendingIds.length} item${pendingIds.length > 1 ? "s" : ""}`
                  : "Add items"}
              </Button>
            }
          />
        </div>

        <div style={{ width: "var(--mp-sizes-22)", flexShrink: 0 }}>
          <Input
            aria-label={`Quantity ${index + 1}`}
            isFullWidth
            inputMode="decimal"
            value={row.quantity}
            onChange={(e) => onQtyChange(cleanDecimal(e.target.value))}
          />
        </div>

        <div style={{ width: "var(--mp-sizes-22)", flexShrink: 0 }}>
          <Select
            aria-label={`Unit ${index + 1}`}
            isFullWidth
            disabled={!selectedItem}
            placeholder="Unit"
            value={row.unit ?? ""}
            onChange={(e) => onUnitChange(e.target.value as UnitCode)}
            options={units.map((u) => ({ value: u, label: UNITS.find((x) => x.code === u)?.label ?? u }))}
          />
        </div>

        <span style={{ visibility: onRemove ? "visible" : "hidden", flexShrink: 0 }}>
          <Tooltip content="Remove ingredient">
            <Button type="button" variant="ghost" iconOnly aria-label="Remove ingredient" onClick={onRemove}>
              <Icon size="sm">
                <Trash2 />
              </Icon>
            </Button>
          </Tooltip>
        </span>
      </div>

      {/* Substitutes — only when an item is selected */}
      {row.item_id && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: "var(--mp-spacing-2)",
            paddingLeft: "var(--mp-spacing-16)",
          }}
        >
          <Text as="span" size="body-small" style={secondary}>
            Substitutes
          </Text>
          {row.substitutes.map((sub) => {
            const subItem = items.find((i) => i.id === sub.item_id);
            const subUnits: string[] = subItem ? compatibleUnits(subItem.unit) : sub.unit ? [sub.unit] : [];
            const unitOptions = [
              ...subUnits.map((u) => ({ value: u, label: u })),
              ...(sub.unit && !subUnits.includes(sub.unit) ? [{ value: sub.unit, label: sub.unit }] : []),
            ];
            return (
              <div key={sub.item_id} style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                <Text as="span" size="body" style={{ minWidth: "var(--mp-sizes-56)" }}>
                  {subItem?.name ?? sub.item_id}
                </Text>
                <div style={{ width: "var(--mp-sizes-22)" }}>
                  <Input
                    aria-label={`Substitute quantity for ${subItem?.name ?? "item"}`}
                    isFullWidth
                    inputMode="decimal"
                    value={sub.quantity}
                    onChange={(e) => updateSub(sub.item_id, { quantity: cleanDecimal(e.target.value) })}
                  />
                </div>
                <div style={{ width: "var(--mp-sizes-22)" }}>
                  <Select
                    aria-label={`Substitute unit for ${subItem?.name ?? "item"}`}
                    isFullWidth
                    value={sub.unit}
                    onChange={(e) => updateSub(sub.item_id, { unit: e.target.value })}
                    options={unitOptions}
                  />
                </div>
                <Tooltip content="Remove substitute">
                  <Button type="button" variant="ghost" iconOnly aria-label="Remove substitute" onClick={() => removeSub(sub.item_id)}>
                    <Icon size="sm">
                      <X />
                    </Icon>
                  </Button>
                </Tooltip>
              </div>
            );
          })}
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
        </div>
      )}
    </div>
  );
}
