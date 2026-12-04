"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Station } from "@/lib/stations";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P, canViewCost, itemPerms } from "@/lib/permissions";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug } from "@/lib/item-types";
import { convert, compatibleUnits } from "@/lib/units";
import { resolveComputedRecipeCost, type ComputedRecipeCost } from "@/lib/cogs-server";
import type { Item } from "@/lib/supabase/types";
import type { UnitCode } from "@/lib/supabase/types";
import {
  MAX_OPTIONS,
  MAX_VALUES,
  combinations,
  variantKey,
  type ProductOption,
  type ProductVariant,
} from "@/lib/product-variants";
import { getProductVariants } from "@/lib/product-variants-server";

const UNIT = z.string().min(1);
const ITEM_TYPE = z.enum(["ingredient", "supply", "product", "prep_item"]);
const CAT_TYPE = z.enum(["ingredient", "supply", "product"]);

const itemSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  brand: z.string().trim().max(120).nullable().optional(),
  category_id: z.string().uuid().nullable(),
  unit: UNIT,
  type: ITEM_TYPE.default("ingredient"),
  default_purchase_cost: z.coerce.number().nonnegative().nullable().optional(),
  default_purchase_cost_unit: z.string().nullable().optional(),
  purchase_unit: z.string().nullable().optional(),
  purchase_unit_qty: z.coerce.number().positive().nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  location_id: z.string().uuid().nullable().optional(),
}).refine(
  (d) =>
    d.default_purchase_cost == null ||
    !d.default_purchase_cost_unit ||
    compatibleUnits(d.unit as UnitCode).includes(d.default_purchase_cost_unit as UnitCode) ||
    (!!d.purchase_unit && d.default_purchase_cost_unit === d.purchase_unit),
  { message: "Default cost unit must be compatible with the item's unit", path: ["default_purchase_cost_unit"] },
).refine(
  (d) => !!d.purchase_unit === !!d.purchase_unit_qty,
  { message: "Purchase unit and its quantity must be set together", path: ["purchase_unit_qty"] },
);

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

const unitConversionSchema = z.object({
  item_id: z.string().uuid(),
  from_unit: z.string().trim().min(1, "Unit is required").max(30),
  factor: z.coerce.number().positive("Quantity must be greater than 0"),
  to_unit: z.string().trim().min(1, "Base unit is required").max(30),
});

export async function createItemUnitConversion(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.INGREDIENTS_EDIT)) return { ok: false, error: "No permission" };

  const parsed = unitConversionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { item_id, factor, to_unit } = parsed.data;
  const from_unit = parsed.data.from_unit.toLowerCase();

  if (from_unit === to_unit) {
    return { ok: false, error: "Conversion unit must be different from the base unit" };
  }

  const supabase = await createClient();
  const { data: item } = await supabase
    .from("items")
    .select("id, type, unit")
    .eq("id", item_id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!item) return { ok: false, error: "Item not found" };
  if (item.type !== "ingredient") return { ok: false, error: "Unit conversions are only available for ingredients" };

  // `to_unit` may be the base unit, a group-compatible unit (g/kg, ml/l), OR
  // another existing conversion unit for this item (nested, e.g. "1 karton =
  // 12 box" where "1 box = 1000 ml"). Validate that it ultimately resolves to
  // the base unit, and reject anything that would create a conversion loop.
  const { data: existing } = await supabase
    .from("item_unit_conversions")
    .select("from_unit, to_unit")
    .eq("item_id", item_id);
  const chain = new Map<string, string>();
  for (const c of (existing ?? []) as { from_unit: string; to_unit: string }[]) chain.set(c.from_unit, c.to_unit);

  const resolves = (() => {
    let u = to_unit as string;
    const walked = new Set<string>();
    for (;;) {
      if (u === item.unit) return "ok";
      if (convert(1, u as UnitCode, item.unit as UnitCode) != null) return "ok"; // group-compatible
      if (u === from_unit || walked.has(u)) return "cycle";                      // loops back
      walked.add(u);
      const next = chain.get(u);
      if (!next) return "deadend";                                              // never reaches base
      u = next;
    }
  })();
  if (resolves === "cycle") return { ok: false, error: "That would create a conversion loop" };
  if (resolves !== "ok") return { ok: false, error: "Unit must ultimately convert to the item's base unit" };

  const { error: unitError } = await supabase
    .from("units")
    .upsert({ code: from_unit, is_system: false }, { onConflict: "tenant_id,code", ignoreDuplicates: true });

  if (unitError) return { ok: false, error: unitError.message };

  const { data, error } = await supabase
    .from("item_unit_conversions")
    .insert({
      item_id,
      from_unit,
      factor,
      to_unit,
      updated_by: profile.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { ok: false, error: `Conversion for "${from_unit}" already exists` };
    return { ok: false, error: error.message };
  }

  revalidatePath(`/inventory/ingredients/${item_id}`);
  revalidatePath("/inventory", "layout");
  return { ok: true, id: data.id };
}

export async function deleteItemUnitConversion(id: string, itemId: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.INGREDIENTS_EDIT)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("item_unit_conversions")
    .delete()
    .eq("id", id)
    .eq("item_id", itemId);

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/inventory/ingredients/${itemId}`);
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

/**
 * Mirror an item's purchase unit into its custom unit conversions so it doesn't
 * have to be entered twice. A purchase unit "1 <unit> = <qty> <base>" is exactly
 * the conversion `from_unit=<unit>, factor=<qty>, to_unit=<base>`. Keeps the
 * mirror in sync on create/update and removes it when the purchase unit changes
 * or is cleared. Ingredients only (that's where custom conversions live).
 */
async function syncPurchaseUnitConversion(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  itemId: string,
  itemType: string,
  baseUnit: string,
  purchaseUnit: string | null | undefined,
  purchaseUnitQty: number | null | undefined,
  prevPurchaseUnit?: string | null,
) {
  if (itemType !== "ingredient") return;
  // Drop the previous mirror when the purchase unit changed or was removed.
  if (prevPurchaseUnit && prevPurchaseUnit !== purchaseUnit) {
    await supabase.from("item_unit_conversions").delete().eq("item_id", itemId).eq("from_unit", prevPurchaseUnit);
  }
  if (purchaseUnit && purchaseUnitQty && purchaseUnitQty > 0 && purchaseUnit !== baseUnit) {
    await supabase.from("units").upsert({ code: purchaseUnit, is_system: false }, { onConflict: "tenant_id,code", ignoreDuplicates: true });
    await supabase.from("item_unit_conversions").upsert(
      { item_id: itemId, from_unit: purchaseUnit, factor: purchaseUnitQty, to_unit: baseUnit, updated_by: profileId },
      { onConflict: "item_id,from_unit" },
    );
  }
}

export async function createItem(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!itemPerms(profile, parsed.data.type).create) return { ok: false, error: "No permission" };

  // Only Super admins may set cost — ignore any cost the client submits otherwise.
  const mayWriteCost = canViewCost(profile);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .insert({
      ...parsed.data,
      default_purchase_cost: mayWriteCost ? (parsed.data.default_purchase_cost ?? null) : null,
      default_purchase_cost_unit: mayWriteCost && parsed.data.default_purchase_cost != null
        ? (parsed.data.default_purchase_cost_unit ?? parsed.data.unit)
        : null,
      location_id: parsed.data.location_id ?? null,
      updated_by: profile.id,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  await syncPurchaseUnitConversion(
    supabase, profile.id, data.id, parsed.data.type, parsed.data.unit,
    parsed.data.purchase_unit, parsed.data.purchase_unit_qty, null,
  );
  revalidatePath("/inventory", "layout");
  return { ok: true, id: data.id };
}

export async function updateItem(id: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!itemPerms(profile, parsed.data.type).edit) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  // Only Super admins may edit cost — otherwise preserve the stored values.
  const mayWriteCost = canViewCost(profile);

  // If unit is changing, fetch current values and convert qty + costs
  const patch: Record<string, unknown> = {
    ...parsed.data,
    location_id: parsed.data.location_id ?? null,
    updated_by: profile.id,
  };
  if (mayWriteCost) {
    patch.default_purchase_cost = parsed.data.default_purchase_cost ?? null;
    // Default cost carries its own unit (may differ from the item's unit, e.g.
    // cost entered "per kg" for a gram-based item) — it's independent of the
    // item's own unit and doesn't need converting when that unit changes.
    patch.default_purchase_cost_unit = parsed.data.default_purchase_cost != null
      ? (parsed.data.default_purchase_cost_unit ?? parsed.data.unit)
      : null;
  } else {
    // The client can't see cost, so never trust its cost fields — keep as-is.
    delete patch.default_purchase_cost;
    delete patch.default_purchase_cost_unit;
  }

  const { data: current } = await supabase
    .from("items")
    .select("unit, on_hand, reserved, last_purchase_cost, avg_purchase_cost, purchase_unit")
    .eq("id", id)
    .maybeSingle();

  if (current && current.unit !== parsed.data.unit) {
    const from = current.unit as UnitCode;
    const to = parsed.data.unit as UnitCode;

    // Quantities: convert forward (e.g. 1000 g → 1 kg)
    const newOnHand = convert(current.on_hand, from, to);
    if (newOnHand != null) patch.on_hand = newOnHand;

    const newReserved = convert(current.reserved, from, to);
    if (newReserved != null) patch.reserved = newReserved;

    // Costs are per-unit, so convert inverse (e.g. Rp 10/g → Rp 10000/kg)
    if (current.last_purchase_cost != null) {
      const newCost = convert(current.last_purchase_cost, to, from);
      if (newCost != null) patch.last_purchase_cost = newCost;
    }
    if (current.avg_purchase_cost != null) {
      const newAvg = convert(current.avg_purchase_cost, to, from);
      if (newAvg != null) patch.avg_purchase_cost = newAvg;
    }
  }

  const { error } = await supabase.from("items").update(patch).eq("id", id);
  if (error) return { ok: false, error: error.message };
  await syncPurchaseUnitConversion(
    supabase, profile.id, id, parsed.data.type, parsed.data.unit,
    parsed.data.purchase_unit, parsed.data.purchase_unit_qty, current?.purchase_unit,
  );
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

/** Product ids (of `ids`) that appear on a sales entry: those can't be deleted, only archived. */
async function soldProductIds(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { data } = await supabase.from("sales_entry_items").select("product_id").in("product_id", ids);
  return new Set((data ?? []).map((r: { product_id: string }) => r.product_id));
}

export type DeleteItemResult = ActionResult | { ok: false; error: string; archivable: true };

export async function deleteItem(id: string): Promise<DeleteItemResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const supabase = await createClient();
  // Products are governed by the Products permission; everything else by Inventory.
  const { data: existing } = await supabase.from("items").select("type").eq("id", id).maybeSingle();
  if (!existing) return { ok: false, error: "Item not found" };
  if (!itemPerms(profile, existing.type).delete) return { ok: false, error: "No permission" };
  if (existing.type === "product" && (await soldProductIds(supabase, [id])).size > 0) {
    return { ok: false, archivable: true, error: "This product has sales, so it can't be deleted. Archive it instead." };
  }

  // Soft-delete: preserve references in purchases, recipes, purchase requests
  const { error } = await supabase
    .from("items")
    .update({ deleted_at: new Date().toISOString(), updated_by: profile.id })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

export type ItemFormData = {
  categories: { id: string; name: string }[];
  units: string[];
  item: Item | null;
  unitLocked: boolean;
};

export async function getItemFormData(itemTypeSlug: string, itemId?: string): Promise<ItemFormData | null> {
  const profile = await getCurrentProfile();

  const config = ITEM_TYPE_CONFIG[itemTypeSlug as ItemTypeSlug];
  if (!config) return null;
  if (!(itemPerms(profile, config.dbType).create || itemPerms(profile, config.dbType).edit)) return null;

  const supabase = await createClient();

  const [categoryResult, unitResult] = await Promise.all([
    config.hasCategories
      ? supabase.from("categories").select("id,name").eq("type", config.dbType).order("name")
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    supabase.from("units").select("code").order("is_system", { ascending: false }).order("code"),
  ]);

  const categories = (categoryResult.data ?? []) as { id: string; name: string }[];
  const units = (unitResult.data ?? []).map((u: { code: string }) => u.code);

  if (!itemId) return { categories, units, item: null, unitLocked: false };

  const [itemResult, r1, r2, r3] = await Promise.all([
    supabase.from("items").select("*").eq("id", itemId).is("deleted_at", null).maybeSingle(),
    supabase.from("purchase_items").select("id", { count: "exact", head: true }).eq("item_id", itemId),
    supabase.from("purchase_request_items").select("id", { count: "exact", head: true }).eq("item_id", itemId),
    supabase.from("recipe_items").select("id", { count: "exact", head: true }).eq("item_id", itemId),
  ]);

  const item = (itemResult.data ?? null) as Item | null;
  const unitLocked = [r1, r2, r3].some((r) => (r.count ?? 0) > 0);

  return { categories, units, item, unitLocked };
}

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: CAT_TYPE.default("ingredient"),
});

export async function createCategory(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!can(profile, P.CATEGORIES_CREATE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .insert({ name: parsed.data.name, type: parsed.data.type, updated_by: profile.id })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true, id: data.id };
}

export async function updateCategory(id: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: existing } = await supabase.from("categories").select("type").eq("id", id).maybeSingle();
  if (!existing) return { ok: false, error: "Category not found" };
  if (!can(profile, P.CATEGORIES_EDIT)) return { ok: false, error: "No permission" };

  const { error } = await supabase
    .from("categories")
    .update({ name: parsed.data.name, updated_by: profile.id })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const supabase = await createClient();

  const { data: cat } = await supabase
    .from("categories")
    .select("is_default, type")
    .eq("id", id)
    .maybeSingle();

  if (!cat) return { ok: false, error: "Category not found" };
  if (!can(profile, P.CATEGORIES_DELETE)) return { ok: false, error: "No permission" };
  if (cat.is_default) return { ok: false, error: "Cannot delete the default category." };

  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

// ─── Product-specific (ala carte / set) ──────────────────────────────────────

const productSchema = z.object({
  name: z.string().trim().max(120).default(""),
  category_id: z.string().uuid().nullable().optional(),
  product_kind: z.enum(["ala_carte", "set"]).default("ala_carte"),
  unit: z.string().default("pcs"),
  status: z.enum(["active", "draft"]).default("active"),
  is_sellable: z.boolean().default(false),
  sell_price: z.coerce.number().nonnegative().nullable().optional(),
  is_addon: z.boolean().default(false),
  station: z.string().trim().min(1).max(60).nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  sku: z.string().trim().max(60).nullable().optional(),
  set_products: z.array(z.object({ id: z.string().uuid(), qty: z.coerce.number().positive() })).optional(),
  /** An add-on: the products it can be added to, and its +price on each. */
  addon_products: z.array(z.object({ id: z.string().uuid(), price: z.coerce.number().nonnegative() })).optional(),
  /** Variants (à la carte only): up to three options, and each combination's price and on/off. */
  options: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string().trim().min(1, "Attribute name is required").max(60),
        values: z
          .array(
            z.object({
              id: z.string().uuid(),
              name: z.string().trim().min(1, "Option is required").max(60),
            }),
          )
          .min(1, "An attribute needs at least one option")
          .max(MAX_VALUES, `An attribute can have up to ${MAX_VALUES} options`),
      }),
    )
    .max(MAX_OPTIONS, `A product can have up to ${MAX_OPTIONS} attributes`)
    .optional(),
  /** One price for every variant (false), or a price per variant (true). */
  variant_price_each: z.boolean().default(false),
  variants: z
    .array(
      z.object({
        value_ids: z.array(z.string().uuid()).min(1).max(MAX_OPTIONS),
        price: z.coerce.number().nonnegative().nullable(),
        is_active: z.boolean(),
      }),
    )
    .optional(),
}).refine(
  (d) => d.status === "draft" || d.name.length > 0,
  { message: "Name is required", path: ["name"] }
);

export type SetProductEntry = { id: string; qty: number };

export type ProductFormData = {
  categories: { id: string; name: string }[];
  units: string[];
  products: { id: string; name: string; itemType?: string; isAddon?: boolean }[];
  item: Item | null;
  setProducts: SetProductEntry[];
  /** For an add-on: the products it goes on, and its +price on each. */
  addonProducts: { id: string; price: number }[];
  /** Variants: the product's attributes and its saved combinations. */
  options: ProductOption[];
  variants: ProductVariant[];
  /** Attribute names used on other products, offered when adding one. */
  attributeNames: string[];
  stations: Station[];
  unitLocked: boolean;
};

export async function getProductFormData(itemId?: string): Promise<ProductFormData | null> {
  const profile = await getCurrentProfile();
  if (!(can(profile, P.PRODUCTS_CREATE) || can(profile, P.PRODUCTS_EDIT))) return null;

  const supabase = await createClient();

  const [categoryResult, unitResult, productResult, sellablePrepResult, stationResult, attributeResult] = await Promise.all([
    supabase.from("categories").select("id,name").eq("type", "product").order("name"),
    supabase.from("units").select("code").order("is_system", { ascending: false }).order("code"),
    supabase.from("items").select("id,name,is_addon").eq("type", "product").is("deleted_at", null).neq("status", "archived").order("name"),
    supabase.from("items").select("id,name").eq("type", "prep_item").eq("is_sellable", true).is("deleted_at", null).order("name"),
    supabase.from("stations").select("id, name, code").order("name"),
    supabase.from("product_options").select("name"),
  ]);
  const attributeNames = [...new Set((attributeResult.data ?? []).map((r: { name: string }) => r.name))].sort((a, b) =>
    a.localeCompare(b),
  );

  const stations = (stationResult.data ?? []) as Station[];
  const categories = (categoryResult.data ?? []) as { id: string; name: string }[];
  const units = (unitResult.data ?? []).map((u: { code: string }) => u.code);
  const products = [
    ...(productResult.data ?? []).map((p: { id: string; name: string; is_addon: boolean }) => ({
      id: p.id,
      name: p.name,
      isAddon: p.is_addon,
      itemType: "product" as const,
    })),
    ...(sellablePrepResult.data ?? []).map((p: { id: string; name: string }) => ({ ...p, itemType: "prep_item" as const })),
  ].sort((a, b) => a.name.localeCompare(b.name));

  if (!itemId) return { categories, units, products, item: null, setProducts: [], addonProducts: [], options: [], variants: [], attributeNames, stations, unitLocked: false };

  const [itemResult, setItemsResult, r1, addonResult, { options, variants }] = await Promise.all([
    supabase.from("items").select("*").eq("id", itemId).maybeSingle(),
    supabase.from("product_set_items").select("product_id, qty").eq("set_id", itemId),
    supabase.from("purchase_items").select("id", { count: "exact", head: true }).eq("item_id", itemId),
    supabase.from("product_addons").select("product_id, price, created_at").eq("addon_id", itemId).order("created_at"),
    getProductVariants(supabase, itemId),
  ]);

  const item = (itemResult.data ?? null) as Item | null;
  const addonProducts = (addonResult.data ?? []).map((r: { product_id: string; price: number }) => ({
    id: r.product_id,
    price: Number(r.price),
  }));
  const setProducts: SetProductEntry[] = (setItemsResult.data ?? []).map(
    (r: { product_id: string; qty: number }) => ({ id: r.product_id, qty: r.qty })
  );
  const unitLocked = (r1.count ?? 0) > 0;

  // Exclude self from available products (can't be inside its own set)
  const filteredProducts = products.filter((p) => p.id !== itemId);

  return { categories, units, products: filteredProducts, item, setProducts, addonProducts, options, variants, attributeNames, stations, unitLocked };
}

type Db = Awaited<ReturnType<typeof createClient>>;

/** With a price per variant, the product's selling price is the lowest sold variant's (lists and menus show it). */
function lowestPrice(variants: { price: number | null; is_active: boolean }[]): number | null {
  const prices = variants.filter((v) => v.is_active && v.price != null).map((v) => v.price as number);
  return prices.length ? Math.min(...prices) : null;
}

/**
 * Save a product's options and variants: options and values keep their ids
 * (so a variant keeps its recipe and order history), removed ones go, and
 * there is one variant per combination of the values. Empty options = no
 * variants. Ids come from the form; one already used by another product is
 * refused.
 */
async function saveProductVariants(
  supabase: Db,
  productId: string,
  options: NonNullable<z.infer<typeof productSchema>["options"]>,
  variants: NonNullable<z.infer<typeof productSchema>["variants"]>,
): Promise<string | null> {
  const optionIds = options.map((o) => o.id);
  const valueIds = options.flatMap((o) => o.values.map((v) => v.id));
  if (new Set(optionIds).size !== optionIds.length || new Set(valueIds).size !== valueIds.length) return "Duplicate option";
  for (const o of options) {
    const names = o.values.map((v) => v.name.toLowerCase());
    if (new Set(names).size !== names.length) return `${o.name} has the same option twice`;
  }
  const optionNames = options.map((o) => o.name.toLowerCase());
  if (new Set(optionNames).size !== optionNames.length) return "Two attributes have the same name";

  if (optionIds.length) {
    const { data: foreign } = await supabase.from("product_options").select("id").in("id", optionIds).neq("product_id", productId);
    if (foreign?.length) return "Invalid option";
  }
  if (valueIds.length) {
    const { data: foreign } = await supabase.from("product_option_values").select("id, option_id").in("id", valueIds);
    if ((foreign ?? []).some((v: { option_id: string }) => !optionIds.includes(v.option_id))) return "Invalid option value";
  }

  // Options: drop the removed ones (their values go with them), then upsert.
  const { data: existingOptions } = await supabase.from("product_options").select("id").eq("product_id", productId);
  const goneOptions = (existingOptions ?? []).map((o: { id: string }) => o.id).filter((id) => !optionIds.includes(id));
  if (goneOptions.length) {
    const { error } = await supabase.from("product_options").delete().in("id", goneOptions);
    if (error) return error.message;
  }
  if (options.length) {
    const { error } = await supabase
      .from("product_options")
      .upsert(options.map((o, i) => ({ id: o.id, product_id: productId, name: o.name, position: i })));
    if (error) return error.message;
    const { data: existingValues } = await supabase.from("product_option_values").select("id").in("option_id", optionIds);
    const goneValues = (existingValues ?? []).map((v: { id: string }) => v.id).filter((id) => !valueIds.includes(id));
    if (goneValues.length) {
      const { error: delError } = await supabase.from("product_option_values").delete().in("id", goneValues);
      if (delError) return delError.message;
    }
    const { error: valueError } = await supabase.from("product_option_values").upsert(
      options.flatMap((o) =>
        o.values.map((v, i) => ({ id: v.id, option_id: o.id, name: v.name, position: i })),
      ),
    );
    if (valueError) return valueError.message;
  }

  // Variants: one per combination; what the form sent for it (price, on/off).
  const sent = new Map(variants.map((v) => [variantKey(v.value_ids), v]));
  const wanted = combinations(options.map((o) => ({ id: o.id, name: o.name, values: o.values })));
  const wantedKeys = new Set(wanted.map(variantKey));
  const { data: existingVariants } = await supabase.from("product_variants").select("id, value_ids").eq("product_id", productId);
  const goneVariants = ((existingVariants ?? []) as { id: string; value_ids: string[] }[])
    .filter((v) => !wantedKeys.has(variantKey(v.value_ids)))
    .map((v) => v.id);
  if (goneVariants.length) {
    const { error } = await supabase.from("product_variants").delete().in("id", goneVariants);
    if (error) return error.message;
  }
  if (wanted.length) {
    const now = new Date().toISOString();
    const { error } = await supabase.from("product_variants").upsert(
      wanted.map((ids, i) => {
        const v = sent.get(variantKey(ids));
        return {
          product_id: productId,
          value_ids: [...ids].sort(),
          price: v?.price ?? null,
          is_active: v?.is_active ?? true,
          position: i,
          updated_at: now,
        };
      }),
      { onConflict: "product_id,value_ids" },
    );
    if (error) return error.message;
  }
  return null;
}

export async function createProductItem(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PRODUCTS_CREATE)) return { ok: false, error: "No permission" };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { name, category_id, product_kind, unit, status, is_sellable, is_addon, station, image_url, description, sku, set_products = [], addon_products = [], options = [], variants = [], variant_price_each } = parsed.data;
  // Variants are for an à la carte product only (not a set, not an add-on).
  const hasVariants = product_kind === "ala_carte" && !is_addon && options.length > 0;
  const priceEach = hasVariants && variant_price_each;
  const sell_price = priceEach ? lowestPrice(variants) ?? parsed.data.sell_price : parsed.data.sell_price;

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("items")
    .insert({ name, category_id, unit, type: "product", product_kind, status, is_sellable, sell_price: sell_price ?? null, is_addon, station: station ?? null, image_url: image_url ?? null, description: description || null, sku: sku || null, variant_price_each: priceEach, updated_by: profile.id })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: skuError(error) ?? error?.message ?? "Failed to create product" };

  if (product_kind === "set" && set_products.length > 0) {
    const { error: setError } = await supabase
      .from("product_set_items")
      .insert(set_products.map((p) => ({ set_id: data.id, product_id: p.id, qty: p.qty })));
    if (setError) return { ok: false, error: setError.message };
  }

  const addonError = await saveAddonProducts(supabase, data.id, is_addon ? addon_products : []);
  if (addonError) return { ok: false, error: addonError };

  const variantError = await saveProductVariants(supabase, data.id, hasVariants ? options : [], hasVariants ? variants : []);
  if (variantError) return { ok: false, error: variantError };

  revalidatePath("/inventory", "layout");
  return { ok: true, id: data.id };
}

/** Replace which products an add-on goes on, and its +price on each. */
async function saveAddonProducts(
  supabase: Awaited<ReturnType<typeof createClient>>,
  addonId: string,
  rows: { id: string; price: number }[],
): Promise<string | null> {
  const { error: delError } = await supabase.from("product_addons").delete().eq("addon_id", addonId);
  if (delError) return delError.message;
  const unique = [...new Map(rows.filter((r) => r.id !== addonId).map((r) => [r.id, r])).values()];
  if (!unique.length) return null;
  const { error } = await supabase
    .from("product_addons")
    .insert(unique.map((r) => ({ addon_id: addonId, product_id: r.id, price: r.price })));
  return error?.message ?? null;
}

export async function updateProductItem(id: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PRODUCTS_EDIT)) return { ok: false, error: "No permission" };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { name, category_id, product_kind, unit, status, is_sellable, is_addon, station, image_url, description, sku, set_products = [], addon_products = [], options = [], variants = [], variant_price_each } = parsed.data;
  // Variants are for an à la carte product only (not a set, not an add-on).
  const hasVariants = product_kind === "ala_carte" && !is_addon && options.length > 0;
  const priceEach = hasVariants && variant_price_each;
  const sell_price = priceEach ? lowestPrice(variants) ?? parsed.data.sell_price : parsed.data.sell_price;

  const supabase = await createClient();

  const { error } = await supabase
    .from("items")
    .update({ name, category_id, unit, product_kind, status, is_sellable, sell_price: sell_price ?? null, is_addon, station: station ?? null, image_url: image_url ?? null, description: description || null, sku: sku || null, variant_price_each: priceEach, updated_by: profile.id })
    .eq("id", id);

  if (error) return { ok: false, error: skuError(error) ?? error.message };

  // Replace set items
  await supabase.from("product_set_items").delete().eq("set_id", id);
  if (product_kind === "set" && set_products.length > 0) {
    const { error: setError } = await supabase
      .from("product_set_items")
      .insert(set_products.map((p) => ({ set_id: id, product_id: p.id, qty: p.qty })));
    if (setError) return { ok: false, error: setError.message };
  }

  const addonError = await saveAddonProducts(supabase, id, is_addon ? addon_products : []);
  if (addonError) return { ok: false, error: addonError };

  const variantError = await saveProductVariants(supabase, id, hasVariants ? options : [], hasVariants ? variants : []);
  if (variantError) return { ok: false, error: variantError };

  revalidatePath("/inventory", "layout");
  return { ok: true };
}

export async function setProductStatus(id: string, status: "active" | "draft" | "archived"): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PRODUCTS_EDIT)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("items")
    .update({ status, updated_by: profile.id })
    .eq("id", id)
    .eq("type", "product");

  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

export async function setItemSellable(id: string, is_sellable: boolean): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PRODUCTS_EDIT)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("items")
    .update({ is_sellable, updated_by: profile.id })
    .eq("id", id)
    .eq("type", "prep_item");

  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

// ─── Sellable prep items (menu presentation) ───────────────────────────────────

const prepSaleSchema = z.object({
  sell_price: z.coerce.number().nonnegative(),
  station: z.string().trim().min(1).max(60),
});

/** Mark a prep item for sale, capturing its selling price + docket station. */
export async function setPrepItemSale(id: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PREP_ITEMS_EDIT)) return { ok: false, error: "No permission" };
  const parsed = prepSaleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("items")
    .update({ is_sellable: true, sell_price: parsed.data.sell_price, station: parsed.data.station, updated_by: profile.id })
    .eq("id", id)
    .eq("type", "prep_item");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

const prepMenuSchema = z.object({
  description: z.string().trim().max(500).nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  unit: z.string().min(1),
  sell_price: z.coerce.number().nonnegative().nullable().optional(),
  station: z.string().trim().min(1).max(60).nullable().optional(),
});

/** Update the menu-presentation fields of a sellable prep item (like a product):
 *  description, category (product/menu), photo, unit, selling price, station. */
export async function updatePrepItemMenu(id: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PREP_ITEMS_EDIT)) return { ok: false, error: "No permission" };
  const parsed = prepMenuSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { description, category_id, image_url, unit, sell_price, station } = parsed.data;

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("items")
    .select("unit, on_hand, reserved")
    .eq("id", id)
    .eq("type", "prep_item")
    .maybeSingle();
  if (!current) return { ok: false, error: "Prep item not found" };

  const patch: Record<string, unknown> = {
    description: description || null,
    category_id: category_id || null,
    image_url: image_url || null,
    unit,
    sell_price: sell_price ?? null,
    station: station ?? null,
    updated_by: profile.id,
  };

  // Convert stock when the base unit changes (e.g. 1000 g → 1 kg).
  if (current.unit !== unit) {
    const nOn = convert(Number(current.on_hand), current.unit as UnitCode, unit as UnitCode);
    if (nOn != null) patch.on_hand = nOn;
    const nRes = convert(Number(current.reserved), current.unit as UnitCode, unit as UnitCode);
    if (nRes != null) patch.reserved = nRes;
  }

  const { error } = await supabase.from("items").update(patch).eq("id", id).eq("type", "prep_item");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  revalidatePath(`/inventory/prep-items/${id}`);
  return { ok: true };
}

// ─── Product drawer ───────────────────────────────────────────────────────────

export type ProductDrawerData = {
  id: string;
  name: string;
  unit: string;
  status: string | null;
  category: string | null;
  recipe: {
    id: string;
    name: string;
    items: { id: string; name: string; quantity: number; unit: string }[];
  } | null;
};

export async function getProductDrawerData(productId: string): Promise<ProductDrawerData | null> {
  const supabase = await createClient();

  const [{ data: item }, { data: recipe }] = await Promise.all([
    supabase
      .from("items")
      .select("id, name, unit, status, categories(name)")
      .eq("id", productId)
      .eq("type", "product")
      .maybeSingle(),
    supabase
      .from("recipes")
      .select("id, name, recipe_items(id, quantity, unit, item:items!item_id(id, name))")
      .eq("product_id", productId)
      .eq("recipe_type", "product")
      .is("variant_id", null)
      .maybeSingle(),
  ]);

  if (!item) return null;

  return {
    id: item.id,
    name: item.name,
    unit: item.unit,
    status: (item as unknown as { status?: string }).status ?? null,
    category: (item as unknown as { categories?: { name: string } | null }).categories?.name ?? null,
    recipe: recipe
      ? {
          id: recipe.id,
          name: recipe.name,
          items: (recipe.recipe_items as unknown as { id: string; quantity: number; unit: string; item: { id: string; name: string } | null }[])
            .filter((ri) => ri.item)
            .map((ri) => ({ id: ri.id, name: ri.item!.name, quantity: ri.quantity, unit: ri.unit })),
        }
      : null,
  };
}

export type IngredientDrawerData = {
  id: string;
  name: string;
  type: string;
  unit: string;
  category: string | null;
  on_hand: number;
  reserved: number;
  available: number;
  stockMode: "full" | "available" | "none";
  itemPageUrl: string;
  editUrl: string;
  canEdit: boolean;
  last_purchase_cost: number | null;
  avg_purchase_cost: number | null;
  default_purchase_cost: number | null;
  default_purchase_cost_unit: string | null;
  purchase_unit: string | null;
  purchase_unit_qty: number | null;
  unit_conversions: { from_unit: string; factor: number; to_unit: string }[];
  computedCost: ComputedRecipeCost | null;
  usedInRecipes: { id: string; name: string; quantity: number; unit: string }[];
  producedByRecipe: { id: string; name: string } | null;
};

export async function getIngredientDrawerData(itemId: string): Promise<IngredientDrawerData | null> {
  const supabase = await createClient();
  const { data: item } = await supabase
    .from("items")
    .select("id, name, type, unit, on_hand, reserved, categories(name), last_purchase_cost, avg_purchase_cost, default_purchase_cost, default_purchase_cost_unit, purchase_unit, purchase_unit_qty, item_unit_conversions(from_unit, factor, to_unit)")
    .eq("id", itemId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!item) return null;

  const typeToSlug: Record<string, string> = {
    ingredient: "ingredients",
    supply: "supplies",
    product: "products",
    prep_item: "prep-items",
  };
  const typeToLabel: Record<string, string> = {
    ingredient: "Ingredient",
    supply: "Asset",
    product: "Product",
    prep_item: "Prep item",
  };
  const stockMode: Record<string, "full" | "available" | "none"> = {
    ingredient: "full",
    supply: "available",
    prep_item: "available",
    product: "none",
  };

  const slug = typeToSlug[item.type] ?? "ingredients";
  const onHand = Number(item.on_hand);
  const reserved = Number(item.reserved);

  // Cost is confidential — only the Super admin role sees it. Compute/return
  // cost only for permitted viewers so values never reach the client otherwise.
  const profile = await getCurrentProfile();
  const viewCost = canViewCost(profile);
  const canEdit = itemPerms(profile, item.type).edit;

  const hasDirectCost = item.avg_purchase_cost != null || item.last_purchase_cost != null || item.default_purchase_cost != null;
  const computedCost = viewCost && item.type === "prep_item" && !hasDirectCost
    ? await resolveComputedRecipeCost(supabase, item.id, item.unit)
    : null;

  const { data: usages } = await supabase
    .from("recipe_items")
    .select("quantity, unit, recipe:recipes(id, name)")
    .eq("item_id", item.id);
  const usedInRecipes = ((usages ?? []) as unknown as { quantity: number; unit: string; recipe: { id: string; name: string } | null }[])
    .filter((u) => u.recipe)
    .map((u) => ({ id: u.recipe!.id, name: u.recipe!.name, quantity: u.quantity, unit: u.unit }));

  let producedByRecipe: { id: string; name: string } | null = null;
  if (item.type === "prep_item") {
    const { data: producingRecipe } = await supabase
      .from("recipes")
      .select("id, name")
      .eq("product_id", item.id)
      .maybeSingle();
    producedByRecipe = producingRecipe ?? null;
  }

  return {
    id: item.id,
    name: item.name,
    type: typeToLabel[item.type] ?? item.type,
    unit: item.unit,
    category: (item as unknown as { categories?: { name: string } | null }).categories?.name ?? null,
    on_hand: onHand,
    reserved,
    available: onHand - reserved,
    stockMode: stockMode[item.type] ?? "none",
    itemPageUrl: `/inventory/${slug}/${item.id}`,
    editUrl: `/inventory/${slug}/${item.id}/edit`,
    canEdit,
    last_purchase_cost: viewCost ? item.last_purchase_cost : null,
    avg_purchase_cost: viewCost ? item.avg_purchase_cost : null,
    default_purchase_cost: viewCost ? item.default_purchase_cost : null,
    default_purchase_cost_unit: viewCost ? item.default_purchase_cost_unit : null,
    purchase_unit: item.purchase_unit,
    purchase_unit_qty: item.purchase_unit_qty,
    unit_conversions: ((item as unknown as { item_unit_conversions?: { from_unit: string; factor: number; to_unit: string }[] }).item_unit_conversions ?? []),
    computedCost,
    usedInRecipes,
    producedByRecipe,
  };
}

// ─── Bulk select actions ──────────────────────────────────────────────────────

/** Require the caller to hold `action` (edit / delete) for every item type in
 * `ids` (Products vs Inventory). Used by the bulk actions which span a type's list. */
async function canOnAllItemTypes(
  profile: Awaited<ReturnType<typeof getCurrentProfile>>,
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[],
  action: "edit" | "delete",
): Promise<boolean> {
  const { data } = await supabase.from("items").select("type").in("id", ids);
  const types = new Set((data ?? []).map((r: { type: string }) => r.type));
  return [...types].every((t) => itemPerms(profile, t)[action]);
}

export async function bulkDeleteItems(ids: string[]): Promise<ActionResult> {
  if (!ids.length) return { ok: false, error: "No items selected" };
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const supabase = await createClient();
  if (!(await canOnAllItemTypes(profile, supabase, ids, "delete"))) return { ok: false, error: "No permission" };
  const sold = (await soldProductIds(supabase, ids)).size;
  if (sold > 0) {
    return {
      ok: false,
      error: sold === 1
        ? "1 selected product has sales, so it can't be deleted. Archive it from its page instead."
        : `${sold} selected products have sales, so they can't be deleted. Archive them from their pages instead.`,
    };
  }
  const { error } = await supabase
    .from("items")
    .update({ deleted_at: new Date().toISOString(), updated_by: profile.id })
    .in("id", ids);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

export type BulkItemPatch = {
  category_id?: string | null;
  /** Products: the station that makes them (a station code). */
  station?: string;
  status?: "active" | "draft";
  location_id?: string | null;
};

export async function bulkUpdateItems(ids: string[], patch: BulkItemPatch): Promise<ActionResult> {
  if (!ids.length) return { ok: false, error: "No items selected" };
  if (!Object.keys(patch).length) return { ok: false, error: "No fields to update" };
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const supabase = await createClient();
  if (!(await canOnAllItemTypes(profile, supabase, ids, "edit"))) return { ok: false, error: "No permission" };
  const { error } = await supabase
    .from("items")
    .update({ ...patch, updated_by: profile.id })
    .in("id", ids);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

// ─── Bulk import ─────────────────────────────────────────────────────────────

export type ConflictResolution = "skip" | "overwrite" | "add_new";

export type ImportRow = {
  name: string;
  category_name?: string;
  unit: string;
  resolution?: ConflictResolution; // only set for rows that conflict
};

export type ImportItemsResult =
  | { ok: true; inserted: number; updated: number; skipped: string[]; created: { categories: string[]; units: string[] } }
  | { ok: false; error: string };

export async function getExistingItemNames(itemTypeSlug: string): Promise<string[]> {
  const profile = await getCurrentProfile();
  const config = ITEM_TYPE_CONFIG[itemTypeSlug as ItemTypeSlug];
  if (!config) return [];
  if (!itemPerms(profile, config.dbType).create) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("items")
    .select("name")
    .eq("type", config.dbType)
    .is("deleted_at", null);

  return (data ?? []).map((i: { name: string }) => i.name);
}

export async function importItems(
  itemTypeSlug: string,
  rows: ImportRow[]
): Promise<ImportItemsResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };

  const config = ITEM_TYPE_CONFIG[itemTypeSlug as ItemTypeSlug];
  if (!config) return { ok: false, error: "Invalid item type" };
  if (!itemPerms(profile, config.dbType).create) return { ok: false, error: "No permission" };

  if (rows.length === 0) return { ok: false, error: "No rows to import" };
  if (rows.length > 500) return { ok: false, error: "Maximum 500 rows per import" };

  const supabase = await createClient();

  // ── Categories ────────────────────────────────────────────────────────────
  let defaultCatId: string | null = null;
  const catMap = new Map<string, string>(); // lowercase name → id
  const createdCategories: string[] = [];

  if (config.hasCategories) {
    const { data: cats } = await supabase
      .from("categories")
      .select("id,name,is_default")
      .eq("type", config.dbType);

    for (const c of cats ?? []) {
      catMap.set(c.name.toLowerCase(), c.id);
      if (c.is_default) defaultCatId = c.id;
    }

    // Auto-create missing categories
    const neededCats = new Set(
      rows
        .map((r) => r.category_name?.trim())
        .filter((n): n is string => !!n && !catMap.has(n.toLowerCase()))
    );
    for (const catName of neededCats) {
      const { data, error } = await supabase
        .from("categories")
        .insert({ name: catName, type: config.dbType, updated_by: profile.id })
        .select("id")
        .single();
      if (!error && data) {
        catMap.set(catName.toLowerCase(), data.id);
        createdCategories.push(catName);
      }
    }
  }

  // ── Units ────────────────────────────────────────────────────────────────
  const { data: unitData } = await supabase.from("units").select("code");
  const validUnits = new Set((unitData ?? []).map((u: { code: string }) => u.code));
  const createdUnits: string[] = [];

  const neededUnits = new Set(
    rows.map((r) => r.unit?.trim()).filter((u): u is string => !!u && !validUnits.has(u))
  );
  for (const code of neededUnits) {
    const { error } = await supabase.from("units").insert({ code, is_system: false });
    if (!error) {
      validUnits.add(code);
      createdUnits.push(code);
    }
  }

  // ── Items ─────────────────────────────────────────────────────────────────
  const skipped: string[] = [];
  const toInsert: Record<string, unknown>[] = [];
  const toUpdate: { id: string; patch: Record<string, unknown> }[] = [];

  const { data: existing } = await supabase
    .from("items")
    .select("id,name")
    .eq("type", config.dbType)
    .is("deleted_at", null);

  // name (lowercase) → id
  const existingMap = new Map((existing ?? []).map((i: { id: string; name: string }) => [i.name.toLowerCase(), i.id]));
  // track all names including ones we're about to insert (avoid intra-batch dupes)
  const seenNames = new Set(existingMap.keys());

  // helper: find a free name with numeric suffix "(1)", "(2)", ...
  const findFreeName = (base: string): string => {
    let n = 1;
    let candidate = `${base} (${n})`;
    while (seenNames.has(candidate.toLowerCase())) {
      n++;
      candidate = `${base} (${n})`;
    }
    return candidate;
  };

  for (const row of rows) {
    const name = String(row.name ?? "").trim();
    const unit = String(row.unit ?? "").trim();

    if (!name) { skipped.push("(empty name)"); continue; }
    if (!unit) { skipped.push(`${name}: unit is empty`); continue; }
    if (!validUnits.has(unit)) { skipped.push(`${name}: unit "${unit}" could not be created`); continue; }

    let category_id: string | null = defaultCatId;
    if (config.hasCategories && row.category_name?.trim()) {
      category_id = catMap.get(row.category_name.trim().toLowerCase()) ?? defaultCatId;
    }

    const patch: Record<string, unknown> = { unit, updated_by: profile.id };
    if (config.hasCategories) patch.category_id = category_id;

    const isConflict = existingMap.has(name.toLowerCase());

    if (isConflict) {
      const resolution = row.resolution ?? "skip";

      if (resolution === "skip") {
        skipped.push(`${name}: skipped`);
        continue;
      }

      if (resolution === "overwrite") {
        const existingId = existingMap.get(name.toLowerCase())!;
        toUpdate.push({ id: existingId, patch: { ...patch, name } });
        continue;
      }

      if (resolution === "add_new") {
        const newName = findFreeName(name);
        toInsert.push({ name: newName, type: config.dbType, ...patch });
        seenNames.add(newName.toLowerCase());
        continue;
      }
    }

    // No conflict — insert normally
    toInsert.push({ name, type: config.dbType, ...patch });
    seenNames.add(name.toLowerCase());
  }

  // Batch insert new items
  let insertedCount = 0;
  if (toInsert.length > 0) {
    const { data: ins, error: insertError } = await supabase
      .from("items")
      .insert(toInsert)
      .select("id");
    if (insertError) return { ok: false, error: insertError.message };
    insertedCount = (ins ?? []).length;
  }

  // Update overwritten items one-by-one (different patches per row)
  let updatedCount = 0;
  for (const { id, patch } of toUpdate) {
    const { error } = await supabase.from("items").update(patch).eq("id", id);
    if (!error) updatedCount++;
  }

  revalidatePath("/inventory", "layout");
  return { ok: true, inserted: insertedCount, updated: updatedCount, skipped, created: { categories: createdCategories, units: createdUnits } };
}

/** A duplicate SKU, in words. */
function skuError(error: { code?: string; message: string } | null): string | null {
  return error?.code === "23505" && error.message.includes("items_sku_unique")
    ? "Another item already has this SKU."
    : null;
}


/**
 * Set or remove an item's photo from its detail page (no trip through the edit
 * form). The upload itself goes straight to storage from the browser; this
 * saves the URL.
 */
export async function setItemPhoto(id: string, imageUrl: string | null): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  const url = z.string().url().nullable().safeParse(imageUrl);
  if (!url.success) return { ok: false, error: "Invalid photo" };

  const supabase = await createClient();
  const { data: item } = await supabase.from("items").select("type").eq("id", id).maybeSingle();
  if (!item) return { ok: false, error: "Item not found" };
  if (!itemPerms(profile, item.type).edit) return { ok: false, error: "No permission" };

  const { error } = await supabase.from("items").update({ image_url: url.data, updated_by: profile.id }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/inventory", "layout");
  return { ok: true };
}
