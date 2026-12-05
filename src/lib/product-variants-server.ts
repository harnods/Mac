import type { createClient } from "@/lib/supabase/server";
import type { ProductOption, ProductVariant } from "@/lib/product-variants";

type Db = Awaited<ReturnType<typeof createClient>>;

/** A product's options (with their values) and its saved variants, in order. */
export async function getProductVariants(
  supabase: Db,
  productId: string,
): Promise<{ options: ProductOption[]; variants: (ProductVariant & { id: string })[] }> {
  const [{ data: optionRows }, { data: variantRows }] = await Promise.all([
    supabase
      .from("product_options")
      .select("id, name, position, values:product_option_values(id, name, position)")
      .eq("product_id", productId)
      .order("position"),
    supabase.from("product_variants").select("id, value_ids, price, is_active, position").eq("product_id", productId).order("position"),
  ]);
  type Row = { id: string; name: string; position: number; values: { id: string; name: string; position: number }[] };
  const options: ProductOption[] = ((optionRows ?? []) as Row[]).map((o) => ({
    id: o.id,
    name: o.name,
    values: [...(o.values ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((v) => ({ id: v.id, name: v.name })),
  }));
  // Stored keys are sorted; hand them back in option order (Hot before Large).
  const order = new Map<string, number>();
  options.forEach((o, i) => o.values.forEach((v) => order.set(v.id, i)));
  const variants = ((variantRows ?? []) as { id: string; value_ids: string[]; price: number | null; is_active: boolean }[]).map((v) => ({
    id: v.id,
    value_ids: [...v.value_ids].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)),
    price: v.price == null ? null : Number(v.price),
    is_active: v.is_active,
  }));
  return { options, variants };
}

/** One thing a sales line can sell: a product, or one of its variants. */
export type Sellable = {
  /** product id, or "product id:variant id". */
  key: string;
  product_id: string;
  variant_id: string | null;
  /** "Americano" or "Americano - Iced, Large". */
  name: string;
  unit: string;
  price: number;
};

/** The key of a sales line: the product, plus its variant when it has one. */
export function sellableKey(productId: string, variantId: string | null | undefined): string {
  return variantId ? `${productId}:${variantId}` : productId;
}

/**
 * The option names of variants, by variant id ("Iced, Large"), for lines
 * that name a variant. Unknown ids are left out.
 */
export async function getVariantNames(supabase: Db, variantIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(variantIds.filter(Boolean))];
  const names = new Map<string, string>();
  if (ids.length === 0) return names;
  const { data: variantRows } = await supabase.from("product_variants").select("id, product_id, value_ids").in("id", ids);
  const rows = (variantRows ?? []) as { id: string; product_id: string; value_ids: string[] }[];
  const productIds = [...new Set(rows.map((r) => r.product_id))];
  const { data: optionRows } = productIds.length
    ? await supabase
        .from("product_options")
        .select("id, product_id, position, values:product_option_values(id, name)")
        .in("product_id", productIds)
    : { data: [] };
  // Option order decides the name order (Hot before Large).
  const valueInfo = new Map<string, { name: string; position: number }>();
  for (const o of (optionRows ?? []) as { position: number; values: { id: string; name: string }[] }[]) {
    for (const v of o.values ?? []) valueInfo.set(v.id, { name: v.name, position: o.position });
  }
  for (const r of rows) {
    const parts = r.value_ids
      .map((id) => valueInfo.get(id))
      .filter((v): v is { name: string; position: number } => Boolean(v))
      .sort((a, b) => a.position - b.position)
      .map((v) => v.name);
    names.set(r.id, parts.join(", "));
  }
  return names;
}

/**
 * Everything that can be sold, for the sales form: a product without
 * variants as itself, a product with variants as each of its sold variants
 * (Americano - Hot, Americano - Iced), priced by the product's price rule.
 */
export async function getSellables(
  supabase: Db,
  products: { id: string; name: string; unit: string; sell_price: number | null; variant_price_each?: boolean | null }[],
): Promise<Sellable[]> {
  const ids = products.map((p) => p.id);
  const { data: variantRows } = ids.length
    ? await supabase
        .from("product_variants")
        .select("id, product_id, price, position")
        .in("product_id", ids)
        .eq("is_active", true)
        .order("position")
    : { data: [] };
  const variants = (variantRows ?? []) as { id: string; product_id: string; price: number | null }[];
  const names = await getVariantNames(supabase, variants.map((v) => v.id));
  const byProduct = new Map<string, typeof variants>();
  for (const v of variants) byProduct.set(v.product_id, [...(byProduct.get(v.product_id) ?? []), v]);

  const out: Sellable[] = [];
  for (const p of products) {
    const base = Number(p.sell_price ?? 0);
    const own = byProduct.get(p.id);
    if (!own?.length) {
      out.push({ key: p.id, product_id: p.id, variant_id: null, name: p.name, unit: p.unit, price: base });
      continue;
    }
    for (const v of own) {
      const label = names.get(v.id);
      out.push({
        key: sellableKey(p.id, v.id),
        product_id: p.id,
        variant_id: v.id,
        name: label ? `${p.name} - ${label}` : p.name,
        unit: p.unit,
        price: p.variant_price_each && v.price != null ? Number(v.price) : base,
      });
    }
  }
  return out;
}
