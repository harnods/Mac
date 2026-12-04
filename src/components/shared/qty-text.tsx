"use client";

import { Button, Tooltip } from "@/pixel";
import { convert, downConversionTarget, formatNum } from "@/lib/units";
import type { UnitCode } from "@/lib/supabase/types";

/**
 * A quantity + unit in a Pixel table cell. When the unit converts down
 * (kg → g, l → ml), a Pixel Tooltip shows the smaller unit, as the old Qty did.
 * With `onClick`, the number is a text-link button (the admin's quick stock
 * adjust on the on-hand cell).
 */
export function QtyText({
  value,
  unit,
  onClick,
  label,
  bare = false,
}: {
  value: number;
  unit: string;
  /** Number only, for a table whose unit sits in its own column (owner rule). */
  bare?: boolean;
  onClick?: () => void;
  /** Accessible name for the button form, e.g. "Adjust stock for Butter". */
  label?: string;
}) {
  const otherUnit = downConversionTarget(unit as UnitCode);
  const converted = otherUnit != null ? convert(value, unit as UnitCode, otherUnit) : null;

  const number = onClick ? (
    <Button
      variant="textLink"
      aria-label={label}
      onClick={(e: React.MouseEvent) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {formatNum(value)}
    </Button>
  ) : (
    <span>{formatNum(value)}</span>
  );

  const content = bare ? (
    number
  ) : (
    <span>
      {number} {unit}
    </span>
  );

  if (converted == null || otherUnit == null) return content;
  return (
    <Tooltip content={`${formatNum(converted)} ${otherUnit}`} placement="top">
      {content}
    </Tooltip>
  );
}
