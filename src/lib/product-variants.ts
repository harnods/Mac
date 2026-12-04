/**
 * Product variants (owner, 2026-12-04). A product has up to three attributes
 * (Temperature: Hot / Iced, Size: Small / Large); every combination of their
 * options is a variant (Hot Small, Hot Large, Iced Small, Iced Large). Price:
 * one price for every variant (the product's selling price), or a price per
 * variant. A variant can be switched off. All optional: a product without
 * attributes sells as before.
 *
 * Shared by the product form, the server actions and (later) ordering, so
 * the price and the variant name are worked out in one place.
 */

export const MAX_OPTIONS = 3;
export const MAX_VALUES = 10;

/** One option of an attribute (Hot). */
export type OptionValue = { id: string; name: string };
/** An attribute (Temperature) and its options. */
export type ProductOption = { id: string; name: string; values: OptionValue[] };
export type ProductVariant = {
  id?: string;
  /** One option per attribute, in attribute order. */
  value_ids: string[];
  /** Its own price, used when the product prices per variant. */
  price: number | null;
  is_active: boolean;
};

/** The stored key of a combination: its option ids, sorted. */
export function variantKey(valueIds: string[]): string {
  return [...valueIds].sort().join("|");
}

/** Every combination of the attributes' options, in attribute order (Hot·Small, Hot·Large, Iced·Small…). */
export function combinations(options: ProductOption[]): string[][] {
  const usable = options.filter((o) => o.values.length > 0);
  if (usable.length === 0) return [];
  return usable.reduce<string[][]>(
    (acc, o) => acc.flatMap((combo) => o.values.map((v) => [...combo, v.id])),
    [[]],
  );
}

/** The option names of a variant, one per attribute, in attribute order. */
export function variantValues(options: ProductOption[], valueIds: string[]): string[] {
  const byId = new Map<string, string>();
  for (const o of options) for (const v of o.values) byId.set(v.id, v.name);
  return valueIds.map((id) => byId.get(id) ?? "");
}

/** "Iced, Large". */
export function variantName(options: ProductOption[], valueIds: string[]): string {
  return variantValues(options, valueIds).filter(Boolean).join(", ");
}

/** What the variant sells for: its own price when the product prices per variant, else the product's. */
export function variantPrice(basePrice: number, priceEach: boolean, v: Pick<ProductVariant, "price">): number {
  return priceEach && v.price != null ? v.price : basePrice;
}

/**
 * The variants for the current attributes: one per combination, keeping what
 * an existing combination already had (its id, price, on/off). New
 * combinations start on, with no price of their own.
 */
export function syncVariants(options: ProductOption[], existing: ProductVariant[]): ProductVariant[] {
  const byKey = new Map(existing.map((v) => [variantKey(v.value_ids), v]));
  return combinations(options).map((ids) => {
    const prev = byKey.get(variantKey(ids));
    return prev ? { ...prev, value_ids: ids } : { value_ids: ids, price: null, is_active: true };
  });
}
