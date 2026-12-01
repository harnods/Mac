"use client";

import { Tooltip } from "@/pixel";
import { rollupItemQty, itemQtyBreakdown, formatNum, type ItemUnitConversion } from "@/lib/units";

/**
 * A base-unit quantity rolled up to the largest whole packaging unit
 * (24000 ml → "2 karton"); a Pixel Tooltip shows the full breakdown.
 */
export function ItemQty({
  baseValue,
  unit,
  conversions,
}: {
  baseValue: number;
  unit: string;
  conversions?: ItemUnitConversion[] | null;
  className?: string;
}) {
  const item = { unit, item_unit_conversions: conversions ?? [] };
  const rolled = rollupItemQty(baseValue, item);
  const breakdown = itemQtyBreakdown(baseValue, item);
  const label = <span>{`${formatNum(rolled.value)} ${rolled.unit}`}</span>;
  if (breakdown.length <= 1) return label;
  return (
    <Tooltip content={breakdown.map((b) => `${formatNum(b.value)} ${b.unit}`).join(" · ")}>{label}</Tooltip>
  );
}
