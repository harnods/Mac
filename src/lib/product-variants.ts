/**
 * Product variants (owner, 2026-12-04). A product has up to three options
 * (Temperature: Hot / Iced, Size: Kids / Regular / Large); every combination
 * of their values is a variant. Price: the product's selling price plus each
 * value's difference, unless the variant has its own price. All optional: a
 * product without options sells as before.
 *
 * Shared by the product form, the server actions and (later) ordering, so
 * the price and the variant name are worked out in one place.
 */

export const MAX_OPTIONS = 3;
export const MAX_VALUES = 10;

export type OptionValue = { id: string; name: string; price_delta: number };
export type ProductOption = { id: string; name: string; values: OptionValue[] };
export type ProductVariant = {
  id?: string;
  /** One value per option, in option order. */
  value_ids: string[];
  /** Null: the product's price plus the values' differences. */
  price: number | null;
  is_active: boolean;
};

/** The stored key of a combination: its value ids, sorted. */
export function variantKey(valueIds: string[]): string {
  return [...valueIds].sort().join("|");
}

/** Every combination of the options' values, in option order (Hot·Regular, Hot·Large, Iced·Regular…). */
export function combinations(options: ProductOption[]): string[][] {
  const usable = options.filter((o) => o.values.length > 0);
  if (usable.length === 0) return [];
  return usable.reduce<string[][]>(
    (acc, o) => acc.flatMap((combo) => o.values.map((v) => [...combo, v.id])),
    [[]],
  );
}

function valueIndex(options: ProductOption[]) {
  const byId = new Map<string, OptionValue>();
  for (const o of options) for (const v of o.values) byId.set(v.id, v);
  return byId;
}

/** "Iced, Large": the variant's value names in option order. */
export function variantName(options: ProductOption[], valueIds: string[]): string {
  const byId = valueIndex(options);
  return valueIds.map((id) => byId.get(id)?.name ?? "").filter(Boolean).join(", ");
}

/** The product's price plus the values' differences (never below zero). */
export function computedPrice(basePrice: number, options: ProductOption[], valueIds: string[]): number {
  const byId = valueIndex(options);
  const sum = valueIds.reduce((s, id) => s + (byId.get(id)?.price_delta ?? 0), basePrice);
  return Math.max(0, sum);
}

/** What the variant sells for: its own price, else the computed one. */
export function variantPrice(basePrice: number, options: ProductOption[], v: Pick<ProductVariant, "value_ids" | "price">): number {
  return v.price ?? computedPrice(basePrice, options, v.value_ids);
}

/**
 * The variants for the current options: one per combination, keeping what an
 * existing combination already had (its id, own price, on/off). New
 * combinations start on, at the computed price.
 */
export function syncVariants(options: ProductOption[], existing: ProductVariant[]): ProductVariant[] {
  const byKey = new Map(existing.map((v) => [variantKey(v.value_ids), v]));
  return combinations(options).map((ids) => {
    const prev = byKey.get(variantKey(ids));
    return prev ? { ...prev, value_ids: ids } : { value_ids: ids, price: null, is_active: true };
  });
}
