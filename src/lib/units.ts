import type { UnitCode } from "./supabase/types";

export const UNITS: { code: UnitCode; label: string }[] = [
  { code: "pcs", label: "Pcs" },
  { code: "g",   label: "g" },
  { code: "kg",  label: "kg" },
  { code: "ml",  label: "ml" },
  { code: "l",   label: "l" },
];

// Conversion groups: units within the same group are interconvertible.
// Numbers are the factor to convert FROM that unit TO the group's base unit.
type Group = { base: string; members: Record<string, number> };

const GROUPS: Group[] = [
  { base: "g",  members: { g: 1, kg: 1000 } },
  { base: "ml", members: { ml: 1, l: 1000 } },
];

function findGroup(unit: string): Group | null {
  return GROUPS.find((g) => unit in g.members) ?? null;
}

export function compatibleUnits(unit: UnitCode): UnitCode[] {
  const g = findGroup(unit);
  if (!g) return [unit];
  return Object.keys(g.members);
}

/**
 * Returns the next smaller unit to convert *down* to (e.g. kg → g, l → ml),
 * or null if the unit is already the smallest in its group (g, ml) or has
 * no conversions. Used to decide whether to show a conversion tooltip —
 * the smaller unit is the practically useful breakdown to show (e.g.
 * "1.5 kg" → tooltip "1500 g"), not the other way around.
 */
export function downConversionTarget(unit: UnitCode): UnitCode | null {
  const g = findGroup(unit);
  if (!g) return null;
  const current = g.members[unit];
  if (current == null) return null;
  const smaller = Object.entries(g.members)
    .filter(([, factor]) => factor < current)
    .sort((a, b) => b[1] - a[1])[0];
  return smaller ? (smaller[0] as UnitCode) : null;
}

export function convert(value: number, from: UnitCode, to: UnitCode): number | null {
  if (from === to) return value;
  const g = findGroup(from);
  if (!g || !(to in g.members)) return null;
  const inBase = value * g.members[from];
  return inBase / g.members[to];
}

/**
 * Converts a weight/volume quantity into a piece count, using a recipe's
 * "weight per pcs" (e.g. 450g of Karaage at 30g/pcs → 15 pcs). Returns null
 * when there's no weight-per-pcs set, or when `unit` isn't convertible to
 * `weightUnit` — callers should treat null as "cannot derive a piece count".
 */
export function convertToPieces(
  qty: number,
  unit: UnitCode,
  weightPerPcs: number | null | undefined,
  weightUnit: UnitCode | null | undefined,
): number | null {
  if (!weightPerPcs || weightPerPcs <= 0 || !weightUnit) return null;
  const inWeightUnit = unit === weightUnit ? qty : convert(qty, unit, weightUnit);
  if (inWeightUnit == null) return null;
  return inWeightUnit / weightPerPcs;
}

/**
 * Converts between a weighed unit and pieces with a recipe's piece weight,
 * either way: 1.200 g at 30 g a piece is 40 pcs, and 9 pcs of tamago at
 * 210 g a piece is 1.890 g. `to` is the stock unit. Null when the piece
 * weight is missing or neither side is a weight.
 */
export function convertByPieceWeight(
  qty: number,
  from: UnitCode,
  to: UnitCode,
  weightPerPcs: number | null | undefined,
  weightUnit: UnitCode | null | undefined,
): number | null {
  if (!weightPerPcs || weightPerPcs <= 0 || !weightUnit) return null;
  const isWeight = (u: UnitCode) => u === weightUnit || convert(1, u, weightUnit) != null;
  // Weighed result, stocked in pieces.
  if (isWeight(from) && !isWeight(to)) return convertToPieces(qty, from, weightPerPcs, weightUnit);
  // Counted result, stocked by weight.
  if (!isWeight(from) && isWeight(to)) {
    const weight = qty * weightPerPcs;
    return to === weightUnit ? weight : convert(weight, weightUnit, to);
  }
  return null;
}

export type ItemUnitConversion = {
  from_unit: UnitCode;
  factor: number;
  to_unit: UnitCode;
};

export function unitOptionsForItem(item: {
  unit: UnitCode;
  purchase_unit?: UnitCode | null;
  item_unit_conversions?: ItemUnitConversion[] | null;
}): UnitCode[] {
  const units = compatibleUnits(item.unit);
  for (const conversion of item.item_unit_conversions ?? []) {
    if (!units.includes(conversion.from_unit)) units.push(conversion.from_unit);
  }
  if (item.purchase_unit && !units.includes(item.purchase_unit)) {
    units.push(item.purchase_unit);
  }
  return units;
}

/**
 * Converts a quantity into an item's own unit, falling back to the item's
 * custom purchase-unit ratio (e.g. "1 bungkus = 5000 g") when the universal
 * g/kg or ml/l conversion doesn't apply. That ratio is specific to this
 * item's packaging, not a general unit-to-unit conversion.
 */
export function convertToItemUnit(
  value: number,
  from: UnitCode,
  item: {
    unit: UnitCode;
    purchase_unit?: UnitCode | null;
    purchase_unit_qty?: number | null;
    item_unit_conversions?: ItemUnitConversion[] | null;
  },
  _seen: Set<string> = new Set(),
): number {
  if (from === item.unit) return value;
  const viaGroup = convert(value, from, item.unit);
  if (viaGroup != null) return viaGroup;
  if (_seen.has(from)) return value; // guard against a conversion cycle
  _seen.add(from);
  const custom = item.item_unit_conversions?.find((conversion) => conversion.from_unit === from);
  if (custom) {
    const qtyInTargetUnit = value * Number(custom.factor);
    // to_unit may be the base unit, a group-compatible unit, OR another custom
    // conversion unit (e.g. "1 karton = 12 box", "1 box = 1000 ml") — resolve
    // the chain recursively until we reach the item's base unit.
    return convertToItemUnit(qtyInTargetUnit, custom.to_unit, item, _seen);
  }
  if (item.purchase_unit && from === item.purchase_unit && item.purchase_unit_qty) {
    return value * item.purchase_unit_qty;
  }
  return value;
}

type RollupItem = {
  unit: UnitCode;
  item_unit_conversions?: ItemUnitConversion[] | null;
};

const isWholeCount = (n: number) => Math.abs(n - Math.round(n)) < 1e-6;

/** Every unit a base-quantity can be expressed in (custom conversions first,
 * then group units, then the base unit), with each unit's base-equivalent size
 * "1 unit = factor base". Sorted largest-first; duplicate sizes de-duped. */
function displayUnitCandidates(item: RollupItem): { unit: string; factor: number }[] {
  const byUnit = new Map<string, number>();
  for (const c of item.item_unit_conversions ?? []) {
    if (byUnit.has(c.from_unit)) continue;
    const factor = convertToItemUnit(1, c.from_unit, item); // base per 1 conversion unit
    if (factor > 0) byUnit.set(c.from_unit, factor);
  }
  for (const u of compatibleUnits(item.unit)) {
    if (u === item.unit || byUnit.has(u)) continue;
    const factor = convert(1, u, item.unit);
    if (factor != null && factor > 0) byUnit.set(u, factor);
  }
  byUnit.set(item.unit, 1);
  return [...byUnit.entries()]
    .map(([unit, factor]) => ({ unit, factor }))
    .sort((a, b) => b.factor - a.factor);
}

/**
 * Roll a base-unit quantity up to the LARGEST unit it's an exact whole multiple
 * of (e.g. 24000 ml with "1 karton = 12000 ml" → 2 karton). Falls to the next
 * smaller unit when not an exact multiple, down to the base unit.
 */
export function rollupItemQty(baseValue: number, item: RollupItem): { value: number; unit: string } {
  for (const c of displayUnitCandidates(item)) {
    const count = baseValue / c.factor;
    if (count >= 1 && isWholeCount(count)) return { value: Math.round(count), unit: c.unit };
  }
  return { value: baseValue, unit: item.unit };
}

/**
 * Full breakdown of a base-unit quantity across every unit it maps to as a whole
 * number (largest → smallest), for a hover tooltip. Duplicate-size units are
 * collapsed. Always includes the base-unit amount.
 */
export function itemQtyBreakdown(baseValue: number, item: RollupItem): { value: number; unit: string }[] {
  const out: { value: number; unit: string }[] = [];
  const seenFactor = new Set<number>();
  for (const c of displayUnitCandidates(item)) {
    if (seenFactor.has(c.factor)) continue;
    const count = baseValue / c.factor;
    if (count >= 1 && isWholeCount(count)) {
      out.push({ value: Math.round(count), unit: c.unit });
      seenFactor.add(c.factor);
    }
  }
  if (!out.some((o) => o.unit === item.unit)) out.push({ value: baseValue, unit: item.unit });
  return out;
}

/**
 * Parses a user-entered decimal string, accepting both "." and "," as the
 * decimal separator (e.g. "2.5" and "2,5" both → 2.5). Also tolerates
 * thousands separators when both separators are present ("1.000,5" → 1000.5,
 * "1,000.5" → 1000.5). Returns NaN for empty/invalid input.
 */
export function parseDecimal(input: string | number | null | undefined): number {
  if (input == null) return NaN;
  if (typeof input === "number") return input;
  let t = input.trim().replace(/\s/g, "");
  if (!t) return NaN;
  const lastDot = t.lastIndexOf(".");
  const lastComma = t.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    // Both present → the later one is the decimal separator
    const decSep = lastDot > lastComma ? "." : ",";
    const thouSep = decSep === "." ? "," : ".";
    t = t.split(thouSep).join("").replace(decSep, ".");
  } else {
    // Only one kind (or none) → treat comma as decimal point
    t = t.replace(",", ".");
  }
  return parseFloat(t);
}

export function formatNum(value: number): string {
  // Indonesian formatting: "." for thousands, "," for decimals.
  // Rounded to 2 decimal places (trailing zeros dropped).
  return value.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

export function formatQty(value: number, unit: UnitCode): string {
  return `${formatNum(value)} ${unit}`;
}

/**
 * Read-only quantity string with automatic up-conversion (g→kg, ml→l at ≥1000),
 * mirroring the <Qty> component. Use in plain-text / tooltip contexts where the
 * <Qty> component (which renders its own tooltip) can't be nested.
 */
export function formatQtyAuto(value: number, unit: string): string {
  if (unit === "g" && Math.abs(value) >= 1000) {
    return `${formatNum(convert(value, "g", "kg") ?? value / 1000)} kg`;
  }
  if (unit === "ml" && Math.abs(value) >= 1000) {
    return `${formatNum(convert(value, "ml", "l") ?? value / 1000)} l`;
  }
  return `${formatNum(value)} ${unit}`;
}
