import type { createClient } from "@/lib/supabase/server";
import { variantName, type ProductOption } from "@/lib/product-variants";

type Db = Awaited<ReturnType<typeof createClient>>;
type PickItem = { id: string; name: string; unit: string; type: string };

/** A variant a recipe can be for. */
export type VariantChoice = { id: string; name: string };
/**
 * Per product with variants: whether its product recipe is still free, and
 * the variants that have no recipe of their own yet.
 */
export type RecipeVariantChoices = Record<string, { baseFree: boolean; variants: VariantChoice[] }>;

/**
 * What a recipe can make (owner, 2026-12-04): an item makes one recipe, and
 * each variant of a product can have one more of its own. An item is offered
 * while its recipe or one of its variants' recipes is still free.
 * `excludeRecipeId`: the recipe being edited, whose own output stays free.
 */
export async function getRecipeOutputs(
  supabase: Db,
  excludeRecipeId?: string,
): Promise<{ products: PickItem[]; variantChoices: RecipeVariantChoices }> {
  let takenQuery = supabase.from("recipes").select("product_id, variant_id").not("product_id", "is", null);
  if (excludeRecipeId) takenQuery = takenQuery.neq("id", excludeRecipeId);
  const [{ data: products }, { data: taken }, { data: optionRows }, { data: variantRows }] = await Promise.all([
    supabase.from("items").select("id, name, unit, type").in("type", ["product", "prep_item"]).is("deleted_at", null).order("name"),
    takenQuery,
    supabase
      .from("product_options")
      .select("id, product_id, name, position, values:product_option_values(id, name, position)")
      .order("position"),
    supabase.from("product_variants").select("id, product_id, value_ids, position").order("position"),
  ]);

  const takenBase = new Set<string>();
  const takenVariant = new Set<string>();
  for (const r of (taken ?? []) as { product_id: string; variant_id: string | null }[]) {
    if (r.variant_id) takenVariant.add(r.variant_id);
    else takenBase.add(r.product_id);
  }

  type OptionRow = { id: string; product_id: string; name: string; values: { id: string; name: string; position: number }[] };
  const optionsOf = new Map<string, ProductOption[]>();
  for (const o of (optionRows ?? []) as OptionRow[]) {
    const list = optionsOf.get(o.product_id) ?? [];
    list.push({ id: o.id, name: o.name, values: [...(o.values ?? [])].sort((a, b) => a.position - b.position) });
    optionsOf.set(o.product_id, list);
  }

  const variantChoices: RecipeVariantChoices = {};
  for (const v of (variantRows ?? []) as { id: string; product_id: string; value_ids: string[] }[]) {
    const options = optionsOf.get(v.product_id) ?? [];
    const entry = (variantChoices[v.product_id] ??= { baseFree: !takenBase.has(v.product_id), variants: [] });
    if (takenVariant.has(v.id)) continue;
    // Name in attribute order (Iced, Large).
    const order = new Map<string, number>();
    options.forEach((o, i) => o.values.forEach((x) => order.set(x.id, i)));
    const ids = [...v.value_ids].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    entry.variants.push({ id: v.id, name: variantName(options, ids) });
  }

  const available = ((products ?? []) as PickItem[]).filter(
    (p) => !takenBase.has(p.id) || (variantChoices[p.id]?.variants.length ?? 0) > 0,
  );
  return { products: available, variantChoices };
}
