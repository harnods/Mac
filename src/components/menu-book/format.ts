import { formatRp } from "@/lib/format";

/** What the menu's formatters read from a product. */
type Priced = {
  sell_price: number | null;
  variant_price_each: boolean | null;
  variants: { id: string; label: string; price: number | null }[];
  addons: { name: string; price: number }[];
};

/** A price formatter: Rp35.000 (formatRp), or the short form of the Story theme (35k). */
export type PriceFormat = (value: number) => string;

/** A price in thousands, without "Rp": 35000 → "35k", 12500 → "12,5k", 800 → "800". */
export function formatK(value: number): string {
  const n = Math.round(value);
  if (Math.abs(n) < 1000) return String(n);
  return `${(n / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}k`;
}

/**
 * A photo at print size: 640px wide through Next's image optimizer, not the
 * original upload (some are ~2 MB; all of them together ~130 MB), so the
 * saved PDF stays small enough to send.
 */
export function menuPhoto(url: string) {
  return `/_next/image?url=${encodeURIComponent(url)}&w=640&q=75`;
}

/**
 * A product's variants as one line: "Hot · Iced", or with their prices when
 * the product prices per variant and they differ ("Regular Rp45.000 · Large Rp55.000").
 */
export function variantLine(p: Pick<Priced, "variants" | "variant_price_each">, fmt: PriceFormat = formatRp): string {
  if (!p.variants.length) return "";
  const prices = new Set(p.variants.map((v) => v.price));
  const priced = !!p.variant_price_each && prices.size > 1;
  return p.variants.map((v) => (priced && v.price != null ? `${v.label} ${fmt(v.price)}` : v.label)).join(" · ");
}

/** A product's add-ons as one line: "Extra shot +Rp8.000 · Oat milk +Rp10.000". */
export function addonLine(p: Pick<Priced, "addons">, fmt: PriceFormat = formatRp): string {
  return p.addons.map((a) => (a.price > 0 ? `${a.name} +${fmt(a.price)}` : a.name)).join(" · ");
}

/** The price shown beside the name: the product's, or "from" the lowest variant price when they differ. */
export function priceLabel(p: Pick<Priced, "sell_price" | "variants" | "variant_price_each">, fmt: PriceFormat = formatRp): string | null {
  if (p.variant_price_each) {
    const prices = p.variants.map((v) => v.price).filter((x): x is number => x != null);
    if (prices.length && new Set(prices).size > 1) return `from ${fmt(Math.min(...prices))}`;
    if (prices.length) return fmt(prices[0]);
  }
  return p.sell_price != null ? fmt(Number(p.sell_price)) : null;
}

