import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { effectiveUnitCost } from "@/lib/cogs";
import { convertToItemUnit } from "@/lib/units";
import { getVariantNames } from "@/lib/product-variants-server";
import { fetchAll } from "@/lib/reports";
import type { UnitCode } from "@/lib/supabase/types";

type Db = Awaited<ReturnType<typeof createClient>>;

export type SalesEntry = {
  id: string;
  entry_date: string;
  gross_sales: number;
  total_discount: number;
  service_charge: number;
  tax_total: number;
  net_sales: number;
};

/** The sales entries in a date range, oldest first. */
export async function loadEntries(supabase: Db, from: string, to: string): Promise<SalesEntry[]> {
  const rows = await fetchAll<SalesEntry>((a, b) =>
    supabase
      .from("sales_entries")
      .select("id, entry_date, gross_sales, total_discount, service_charge, tax_total, net_sales")
      .gte("entry_date", from)
      .lte("entry_date", to)
      .order("entry_date")
      .order("id")
      .range(a, b),
  );
  return rows.map((e) => ({
    ...e,
    gross_sales: Number(e.gross_sales),
    total_discount: Number(e.total_discount),
    service_charge: Number(e.service_charge),
    tax_total: Number(e.tax_total),
    net_sales: Number(e.net_sales),
  }));
}

export type Product = {
  id: string;
  name: string;
  unit: string;
  sell_price: number | null;
  variant_price_each: boolean;
  is_addon: boolean;
  status: string;
  category: string;
};

/** Every product (archived ones too: they still have sales), by id. */
export async function loadProducts(supabase: Db): Promise<Map<string, Product>> {
  const rows = await fetchAll<Omit<Product, "category"> & { categories: { name: string } | null }>((a, b) =>
    supabase
      .from("items")
      .select("id, name, unit, sell_price, variant_price_each, is_addon, status, categories(name)")
      .eq("type", "product")
      .order("id")
      .range(a, b),
  );
  return new Map(
    rows.map((p) => [
      p.id,
      {
        id: p.id,
        name: p.name,
        unit: p.unit,
        sell_price: p.sell_price != null ? Number(p.sell_price) : null,
        variant_price_each: p.variant_price_each,
        is_addon: p.is_addon,
        status: p.status,
        category: p.is_addon ? "Add-ons" : (p.categories?.name ?? "Uncategorized"),
      },
    ]),
  );
}

export type SaleLine = {
  date: string;
  product: Product;
  variantId: string | null;
  variantName: string | null;
  qty: number;
  unit: string;
  /** qty × the price it sold at. */
  revenue: number;
};

/**
 * Every product line sold in a date range, with its product, variant name
 * and revenue. A line without its own price (entered before prices were kept
 * per line) is valued at today's price of the product or its variant.
 */
export async function loadSaleLines(supabase: Db, from: string, to: string, products?: Map<string, Product>): Promise<SaleLine[]> {
  const productMap = products ?? (await loadProducts(supabase));
  type Row = { product_id: string; variant_id: string | null; qty: number; unit: string; unit_price: number | null; entry: { entry_date: string } };
  const rows = await fetchAll<Row>((a, b) =>
    supabase
      .from("sales_entry_items")
      .select("product_id, variant_id, qty, unit, unit_price, entry:sales_entries!inner(entry_date)")
      .gte("entry.entry_date", from)
      .lte("entry.entry_date", to)
      .order("id")
      .range(a, b),
  );
  const variantIds = [...new Set(rows.map((r) => r.variant_id).filter((v): v is string => Boolean(v)))];
  const names = await getVariantNames(supabase, variantIds);
  const { data: variantRows } = variantIds.length
    ? await supabase.from("product_variants").select("id, price").in("id", variantIds)
    : { data: [] };
  const variantPrice = new Map(((variantRows ?? []) as { id: string; price: number | null }[]).map((v) => [v.id, v.price]));

  const out: SaleLine[] = [];
  for (const r of rows) {
    const p = productMap.get(r.product_id);
    if (!p) continue;
    const own = r.variant_id ? variantPrice.get(r.variant_id) : null;
    const price =
      r.unit_price != null ? Number(r.unit_price) : p.variant_price_each && own != null ? Number(own) : Number(p.sell_price ?? 0);
    const qty = Number(r.qty);
    out.push({
      date: r.entry.entry_date,
      product: p,
      variantId: r.variant_id,
      variantName: r.variant_id ? (names.get(r.variant_id) ?? null) : null,
      qty,
      unit: r.unit,
      revenue: qty * price,
    });
  }
  return out;
}

type CostItem = {
  id: string;
  name: string;
  type: string;
  unit: UnitCode;
  category: string;
  on_hand: number;
  last_purchase_cost: number | null;
  avg_purchase_cost: number | null;
  default_purchase_cost: number | null;
  default_purchase_cost_unit: UnitCode | null;
  purchase_unit: UnitCode | null;
  purchase_unit_qty: number | null;
};
type RecipeRow = {
  product_id: string;
  variant_id: string | null;
  yield_qty: number;
  recipe_items: { item_id: string; quantity: number; unit: UnitCode }[];
};

export type CostBook = {
  items: Map<string, CostItem>;
  /** Cost of one unit (in its own unit) of an ingredient, supply or prep item. */
  itemCost: (itemId: string) => number | null;
  /** Cost of one unit of a product (or of its variant, when it has its own recipe). */
  productCost: (productId: string, variantId?: string | null) => { cost: number; incomplete: boolean } | null;
};

/**
 * Costs worked out in memory from the items and their recipes: bought items
 * at their purchase cost (average, else last, else the default estimate),
 * prep items made in-house at the cost of the recipe that makes them.
 */
export async function loadCostBook(supabase: Db): Promise<CostBook> {
  const [itemRows, recipeRows] = await Promise.all([
    fetchAll<Omit<CostItem, "category"> & { categories: { name: string } | null; deleted_at: string | null }>((a, b) =>
      supabase
        .from("items")
        .select("id, name, type, unit, on_hand, last_purchase_cost, avg_purchase_cost, default_purchase_cost, default_purchase_cost_unit, purchase_unit, purchase_unit_qty, deleted_at, categories(name)")
        .order("id")
        .range(a, b),
    ),
    fetchAll<RecipeRow>((a, b) =>
      supabase.from("recipes").select("product_id, variant_id, yield_qty, recipe_items(item_id, quantity, unit)").order("id").range(a, b),
    ),
  ]);
  const num = (v: number | null) => (v != null ? Number(v) : null);
  const items = new Map<string, CostItem>(
    itemRows.map((i) => [
      i.id,
      {
        ...i,
        on_hand: Number(i.on_hand ?? 0),
        last_purchase_cost: num(i.last_purchase_cost),
        avg_purchase_cost: num(i.avg_purchase_cost),
        default_purchase_cost: num(i.default_purchase_cost),
        purchase_unit_qty: num(i.purchase_unit_qty),
        category: i.categories?.name ?? "Uncategorized",
      },
    ]),
  );
  const productRecipe = new Map<string, RecipeRow>();
  const variantRecipe = new Map<string, RecipeRow>();
  for (const r of recipeRows) {
    if (r.variant_id) variantRecipe.set(r.variant_id, r);
    else productRecipe.set(r.product_id, r);
  }

  const memo = new Map<string, { cost: number; incomplete: boolean } | null>();
  function recipeCost(r: RecipeRow, seen: Set<string>): { cost: number; incomplete: boolean } | null {
    if (!r.recipe_items?.length || !Number(r.yield_qty)) return null;
    let total = 0;
    let incomplete = false;
    for (const ri of r.recipe_items) {
      const it = items.get(ri.item_id);
      const c = it ? costOf(it, seen) : null;
      if (!it || !c) {
        incomplete = true;
        continue;
      }
      if (c.incomplete) incomplete = true;
      total += convertToItemUnit(Number(ri.quantity), ri.unit, it) * c.cost;
    }
    return { cost: total / Number(r.yield_qty), incomplete };
  }
  function costOf(it: CostItem, seen: Set<string>): { cost: number; incomplete: boolean } | null {
    if (memo.has(it.id)) return memo.get(it.id)!;
    const direct = effectiveUnitCost(it);
    let out: { cost: number; incomplete: boolean } | null = direct ? { cost: direct.value, incomplete: false } : null;
    if (!out && it.type === "prep_item" && !seen.has(it.id)) {
      const r = productRecipe.get(it.id);
      if (r) out = recipeCost(r, new Set([...seen, it.id]));
    }
    memo.set(it.id, out);
    return out;
  }

  return {
    items,
    itemCost: (id) => {
      const it = items.get(id);
      return it ? (costOf(it, new Set())?.cost ?? null) : null;
    },
    productCost: (productId, variantId) => {
      const r = (variantId ? variantRecipe.get(variantId) : undefined) ?? productRecipe.get(productId);
      return r ? recipeCost(r, new Set([productId])) : null;
    },
  };
}

/** "Americano - Iced", or the product name alone. */
export function lineName(l: Pick<SaleLine, "product" | "variantName">): string {
  return l.variantName ? `${l.product.name} - ${l.variantName}` : l.product.name;
}
