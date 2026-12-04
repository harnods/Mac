/**
 * A shift's colour (owner, 2026-12-04): one of six categorical keys stored in
 * `shifts.color`, each a Pixel chart category token, so a schedule reads at a
 * glance. Red and gray are left out: red already means Day off, gray means no
 * shift. Keep the keys in step with the check in
 * supabase/migrations/20261204120000_shift_color.sql.
 */
export const SHIFT_COLORS = [
  { value: "blue", label: "Blue", token: "var(--mp-colors-chart-cat01-bold)" },
  { value: "teal", label: "Teal", token: "var(--mp-colors-chart-cat02-bold)" },
  { value: "violet", label: "Violet", token: "var(--mp-colors-chart-cat03-bold)" },
  { value: "orange", label: "Orange", token: "var(--mp-colors-chart-cat04-bold)" },
  { value: "lime", label: "Lime", token: "var(--mp-colors-chart-cat07-bold)" },
  { value: "pink", label: "Pink", token: "var(--mp-colors-chart-cat08-bold)" },
] as const;

export type ShiftColor = (typeof SHIFT_COLORS)[number]["value"];

export const SHIFT_COLOR_VALUES = SHIFT_COLORS.map((c) => c.value) as [ShiftColor, ...ShiftColor[]];

/** The colour token for a stored key, or null when the shift has none. */
export function shiftColorToken(color: string | null | undefined): string | null {
  return SHIFT_COLORS.find((c) => c.value === color)?.token ?? null;
}

/** The colour a new shift starts with: the one the fewest shifts use. */
export function nextShiftColor(used: (string | null | undefined)[]): ShiftColor {
  let best: ShiftColor = SHIFT_COLORS[0].value;
  let bestCount = Infinity;
  for (const c of SHIFT_COLORS) {
    const n = used.filter((u) => u === c.value).length;
    if (n < bestCount) {
      best = c.value;
      bestCount = n;
    }
  }
  return best;
}
