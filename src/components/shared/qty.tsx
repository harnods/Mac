"use client";

import { Tooltip } from "@/pixel";
import { convert, downConversionTarget, formatNum } from "@/lib/units";
import type { UnitCode } from "@/lib/supabase/types";

/**
 * A quantity + unit. With `auto` (default), 1000+ g / ml shows in kg / l and a
 * Pixel Tooltip keeps the exact base value; otherwise, when the unit converts
 * down (kg → g, l → ml), the tooltip shows the smaller unit.
 */
export function Qty({
  value,
  unit,
  auto = true,
  bare = false,
}: {
  value: number;
  unit: string;
  className?: string;
  auto?: boolean;
  /**
   * Number only, for a table whose unit sits in its own column (owner rule:
   * qty and unit in separate columns). No up-conversion, so the number always
   * matches the unit column; the tooltip still shows the other unit.
   */
  bare?: boolean;
}) {
  const upUnit = auto && !bare
    ? unit === "g" && Math.abs(value) >= 1000
      ? "kg"
      : unit === "ml" && Math.abs(value) >= 1000
        ? "l"
        : null
    : null;

  if (upUnit) {
    const converted = convert(value, unit as UnitCode, upUnit as UnitCode) ?? value / 1000;
    return (
      <Tooltip content={`${formatNum(value)} ${unit}`}>
        <span>
          {formatNum(converted)} {upUnit}
        </span>
      </Tooltip>
    );
  }

  const otherUnit = downConversionTarget(unit as UnitCode);
  const converted = otherUnit != null ? convert(value, unit as UnitCode, otherUnit) : null;
  const label = bare ? (
    <span>{formatNum(value)}</span>
  ) : (
    <span>
      {formatNum(value)} {unit}
    </span>
  );
  if (converted == null || otherUnit == null) return label;
  return <Tooltip content={`${formatNum(converted)} ${otherUnit}`}>{label}</Tooltip>;
}
