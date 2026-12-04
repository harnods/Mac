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
      .select("id, name, position, values:product_option_values(id, name, price_delta, position)")
      .eq("product_id", productId)
      .order("position"),
    supabase.from("product_variants").select("id, value_ids, price, is_active, position").eq("product_id", productId).order("position"),
  ]);
  type Row = { id: string; name: string; position: number; values: { id: string; name: string; price_delta: number; position: number }[] };
  const options: ProductOption[] = ((optionRows ?? []) as Row[]).map((o) => ({
    id: o.id,
    name: o.name,
    values: [...(o.values ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((v) => ({ id: v.id, name: v.name, price_delta: Number(v.price_delta) })),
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
