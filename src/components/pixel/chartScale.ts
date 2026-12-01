/** Scale helpers shared by `LineChart` and `HeatmapChart`. Pure, so they tree-shake. */

/** A rounded axis maximum, so the ticks read 0 / 25 / 50 … rather than 0 / 23.7. */
export function niceMax(max: number, ticks = 4): number {
  if (max <= 0) return ticks;
  const step = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(step));
  const nice = [1, 2, 2.5, 5, 10].find((m) => m * magnitude >= step) ?? 10;
  return nice * magnitude * ticks;
}

/**
 * An axis that ends on a round step just above `max`. With `integer` the step
 * is a whole number, so counts never print the same rounded tick twice
 * (0 / 0 / 1 / 1 / 1 for a maximum of 1); the axis then has fewer ticks.
 */
export function niceScale(
  max: number,
  ticks = 4,
  integer = false,
): { max: number; step: number; count: number } {
  if (max <= 0) return { max: integer ? 1 : ticks, step: 1, count: integer ? 1 : ticks };
  const raw = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const steps = integer && magnitude < 10 ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  let step = (steps.find((m) => m * magnitude >= raw) ?? 10) * magnitude;
  if (integer) step = Math.max(1, Math.round(step));
  const count = Math.max(1, Math.ceil(max / step - 1e-9));
  return { max: count * step, step, count };
}

/** Steps of the sequential ramp; 0 is "none" and reads as the empty surface. */
export const HEATMAP_LEVELS = 4;

/** Which ramp step a value sits on: 0 for nothing, else 1…HEATMAP_LEVELS. */
export function heatmapLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(1, Math.min(HEATMAP_LEVELS, Math.ceil((value / max) * HEATMAP_LEVELS)));
}
