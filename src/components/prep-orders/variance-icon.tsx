"use client";

import { Tooltip } from "@/pixel";
import { AlertTriangle } from "@/pixel/icons";
import { formatNum, formatQtyAuto } from "@/lib/units";

type Props = {
  targetQty: number;
  actualQty: number;
  unit: string;
  reason: string | null;
};

/** A yield-variance marker: danger for waste, warning for non-standard; a Pixel Tooltip explains it. */
export function VarianceIcon({ targetQty, actualQty, unit, reason }: Props) {
  const variance = actualQty - targetQty;
  const isWaste = variance < 0;
  const summary =
    `${isWaste ? "Waste" : "Non-standard"} · target ${formatQtyAuto(targetQty, unit)} → actual ` +
    `${formatQtyAuto(actualQty, unit)} (${variance > 0 ? "+" : ""}${formatNum(variance)})`;

  return (
    <Tooltip content={reason ? `${summary}. ${reason}` : summary} placement="top">
      <span
        tabIndex={0}
        aria-label={summary}
        style={{
          display: "inline-flex",
          flexShrink: 0,
          color: isWaste ? "var(--mp-colors-icon-danger)" : "var(--mp-colors-icon-warning)",
        }}
      >
        <AlertTriangle size={16} aria-hidden="true" />
      </span>
    </Tooltip>
  );
}
