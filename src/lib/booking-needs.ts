import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { convert } from "@/lib/units";

export type NeedLine = { product_id: string; variant_id: string | null; qty: number };

export type IngredientNeed = {
  id: string;
  name: string;
  type: string;
  unit: string;
  /** Needed for these lines, in the item's own unit. */
  needed: number;
  onHand: number;
};

type RecipeRow = {
  product_id: string;
  variant_id: string | null;
  yield_qty: number;
  recipe_items: { item_id: string; quantity: number; unit: string; item: { id: string; name: string; unit: string; type: string; on_hand: number } | null }[];
};

/**
 * What a pre-order takes from the kitchen: each product's recipe (a variant's
 * own recipe when it has one) scaled to the quantity ordered, summed per item,
 * beside what's in stock. Prep items show as themselves (they're made ahead by
 * a prep order), not broken down further.
 */
export async function ingredientNeeds(supabase: SupabaseClient, lines: NeedLine[]): Promise<{ needs: IngredientNeed[]; noRecipe: string[] }> {
  const productIds = [...new Set(lines.map((l) => l.product_id))];
  if (!productIds.length) return { needs: [], noRecipe: [] };
  const select = "product_id, variant_id, yield_qty, recipe_items(item_id, quantity, unit, item:items(id, name, unit, type, on_hand))";
  const variantIds = [...new Set(lines.map((l) => l.variant_id).filter((v): v is string => !!v))];
  const [{ data: productRecipes }, { data: variantRecipes }, { data: products }] = await Promise.all([
    supabase.from("recipes").select(select).in("product_id", productIds).is("variant_id", null),
    variantIds.length ? supabase.from("recipes").select(select).in("variant_id", variantIds) : Promise.resolve({ data: [] }),
    supabase.from("items").select("id, name").in("id", productIds),
  ]);
  const byProduct = new Map(((productRecipes ?? []) as unknown as RecipeRow[]).map((r) => [r.product_id, r]));
  const byVariant = new Map(((variantRecipes ?? []) as unknown as RecipeRow[]).map((r) => [r.variant_id!, r]));
  const productName = new Map(((products ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));

  const needs = new Map<string, IngredientNeed>();
  const noRecipe = new Set<string>();
  for (const l of lines) {
    const r = (l.variant_id ? byVariant.get(l.variant_id) : undefined) ?? byProduct.get(l.product_id);
    if (!r || !Number(r.yield_qty) || !r.recipe_items?.length) {
      noRecipe.add(productName.get(l.product_id) ?? "A product");
      continue;
    }
    for (const ri of r.recipe_items) {
      if (!ri.item) continue;
      const per = (convert(Number(ri.quantity), ri.unit, ri.item.unit) ?? Number(ri.quantity)) / Number(r.yield_qty);
      const n = needs.get(ri.item.id) ?? { id: ri.item.id, name: ri.item.name, type: ri.item.type, unit: ri.item.unit, needed: 0, onHand: Number(ri.item.on_hand ?? 0) };
      n.needed += per * l.qty;
      needs.set(ri.item.id, n);
    }
  }
  return { needs: [...needs.values()].sort((a, b) => a.name.localeCompare(b.name)), noRecipe: [...noRecipe].sort() };
}
