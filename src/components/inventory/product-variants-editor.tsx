"use client";

import {
  Button,
  FormControl,
  FormRow,
  Icon,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Toggle,
  Tooltip,
} from "@/pixel";
import { CircleMinus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { parseDecimal } from "@/lib/units";
import {
  MAX_OPTIONS,
  MAX_VALUES,
  computedPrice,
  syncVariants,
  variantName,
  type ProductOption,
  type ProductVariant,
} from "@/lib/product-variants";

/** What the form edits: prices as typed text. */
export type OptionDraft = { id: string; name: string; values: { id: string; name: string; delta: string }[] };
export type VariantDraft = { id?: string; value_ids: string[]; price: string | null; is_active: boolean };
export type VariantErrors = Record<string, string>;

const newValue = () => ({ id: crypto.randomUUID(), name: "", delta: "" });
const newOption = (): OptionDraft => ({ id: crypto.randomUUID(), name: "", values: [newValue()] });

/** A price difference: digits, one decimal separator, and a leading minus (Kids is cheaper). */
function cleanSigned(raw: string) {
  const neg = raw.trim().startsWith("-");
  return (neg ? "-" : "") + cleanDecimal(raw);
}

const toNumber = (s: string) => (s.trim() && s.trim() !== "-" ? parseDecimal(s) : 0);

/** The options as the shared variant logic reads them (blank values left out). */
export function toOptions(drafts: OptionDraft[]): ProductOption[] {
  return drafts.map((o) => ({
    id: o.id,
    name: o.name.trim(),
    values: o.values.filter((v) => v.name.trim()).map((v) => ({ id: v.id, name: v.name.trim(), price_delta: toNumber(v.delta) })),
  }));
}

export function optionDrafts(options: ProductOption[]): OptionDraft[] {
  return options.map((o) => ({
    id: o.id,
    name: o.name,
    values: o.values.map((v) => ({ id: v.id, name: v.name, delta: v.price_delta ? String(v.price_delta) : "" })),
  }));
}

export function variantDrafts(variants: ProductVariant[]): VariantDraft[] {
  return variants.map((v) => ({ ...v, price: v.price == null ? null : String(v.price) }));
}

/** The variants for the current options, keeping each combination's price and on/off. */
export function syncDrafts(options: OptionDraft[], variants: VariantDraft[]): VariantDraft[] {
  const synced = syncVariants(
    toOptions(options),
    variants.map((v) => ({ ...v, price: v.price == null ? null : toNumber(v.price) })),
  );
  const byKey = new Map(variants.map((v) => [[...v.value_ids].sort().join("|"), v]));
  return synced.map((v) => {
    const prev = byKey.get([...v.value_ids].sort().join("|"));
    return { ...v, price: prev?.price ?? null };
  });
}

/** Required fields: every option has a name and at least one named value. */
export function validateOptions(options: OptionDraft[]): VariantErrors {
  const errors: VariantErrors = {};
  for (const o of options) {
    if (!o.name.trim()) errors[o.id] = "You must fill in option name";
    for (const v of o.values) if (!v.name.trim()) errors[v.id] = "You must fill in value";
  }
  return errors;
}

/**
 * Variants in the product form: up to three options (Temperature, Size), each
 * with its values and their price difference, then every combination with its
 * price (the computed one until a price is typed) and whether it is sold.
 */
export function ProductVariantsEditor({
  options,
  variants,
  basePrice,
  errors,
  onChange,
}: {
  options: OptionDraft[];
  variants: VariantDraft[];
  basePrice: number;
  errors: VariantErrors;
  onChange: (options: OptionDraft[], variants: VariantDraft[]) => void;
}) {
  const setOptions = (next: OptionDraft[]) => onChange(next, syncDrafts(next, variants));
  const patchOption = (id: string, patch: (o: OptionDraft) => OptionDraft) =>
    setOptions(options.map((o) => (o.id === id ? patch(o) : o)));
  const shared = toOptions(options);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      {options.length === 0 && (
        <Text style={{ color: "var(--mp-colors-text-secondary)" }}>
          Sell this product in more than one way, like hot or iced, or in sizes. Each combination gets its own price.
        </Text>
      )}

      {options.map((o, oi) => (
        <div key={o.id} style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--mp-spacing-2)" }}>
            <div style={{ flex: "0 1 calc((100% - var(--mp-spacing-6)) / 2)", minWidth: 0 }}>
              <FormControl
                label={`Option ${oi + 1}`}
                htmlFor={`option-${o.id}`}
                isRequired
                isInvalid={!!errors[o.id]}
                errorMessage={errors[o.id]}
                helpText={oi === 0 ? "For example Temperature or Size." : undefined}
              >
                <Input
                  id={`option-${o.id}`}
                  isFullWidth
                  maxLength={60}
                  isInvalid={!!errors[o.id]}
                  value={o.name}
                  onChange={(e) => patchOption(o.id, (x) => ({ ...x, name: e.target.value }))}
                />
              </FormControl>
            </div>
            {/* Level with the input, under its label. */}
            <div style={{ paddingTop: "var(--mp-spacing-6)" }}>
              <Tooltip content="Remove option">
                <Button
                  type="button"
                  variant="ghost"
                  iconOnly
                  aria-label={`Remove ${o.name || `option ${oi + 1}`}`}
                  onClick={() => setOptions(options.filter((x) => x.id !== o.id))}
                >
                  <Icon size="sm">
                    <CircleMinus />
                  </Icon>
                </Button>
              </Tooltip>
            </div>
          </div>

          {o.values.map((v, vi) => (
            <div key={v.id} style={{ display: "flex", alignItems: "flex-start", gap: "var(--mp-spacing-2)" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <FormRow>
                  <FormControl
                    label="Value"
                    htmlFor={`value-${v.id}`}
                    isRequired
                    isInvalid={!!errors[v.id]}
                    errorMessage={errors[v.id]}
                  >
                    <Input
                      id={`value-${v.id}`}
                      isFullWidth
                      maxLength={60}
                      isInvalid={!!errors[v.id]}
                      value={v.name}
                      onChange={(e) =>
                        patchOption(o.id, (x) => ({
                          ...x,
                          values: x.values.map((y) => (y.id === v.id ? { ...y, name: e.target.value } : y)),
                        }))
                      }
                    />
                  </FormControl>
                  <FormControl label="Price difference" htmlFor={`delta-${v.id}`} helpText={vi === 0 ? "Added to the selling price. 0 keeps the same price." : undefined}>
                    <Input
                      id={`delta-${v.id}`}
                      inputMode="decimal"
                      autoComplete="off"
                      prefix="Rp"
                      isFullWidth
                      value={v.delta}
                      onChange={(e) =>
                        onChange(
                          options.map((x) =>
                            x.id === o.id
                              ? { ...x, values: x.values.map((y) => (y.id === v.id ? { ...y, delta: cleanSigned(e.target.value) } : y)) }
                              : x,
                          ),
                          variants,
                        )
                      }
                    />
                  </FormControl>
                </FormRow>
              </div>
              {/* Level with the inputs, under their labels. */}
              <div style={{ paddingTop: "var(--mp-spacing-6)" }}>
                <Tooltip content="Remove value">
                  <Button
                    type="button"
                    variant="ghost"
                    iconOnly
                    aria-label={`Remove ${v.name || "value"}`}
                    isDisabled={o.values.length === 1}
                    onClick={() => patchOption(o.id, (x) => ({ ...x, values: x.values.filter((y) => y.id !== v.id) }))}
                  >
                    <Icon size="sm">
                      <CircleMinus />
                    </Icon>
                  </Button>
                </Tooltip>
              </div>
            </div>
          ))}

          {o.values.length < MAX_VALUES && (
            <div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => patchOption(o.id, (x) => ({ ...x, values: [...x.values, newValue()] }))}
              >
                Add value
              </Button>
            </div>
          )}
        </div>
      ))}

      {options.length < MAX_OPTIONS && (
        <div>
          <Button type="button" variant="secondary" onClick={() => setOptions([...options, newOption()])}>
            Add option
          </Button>
        </div>
      )}

      {variants.length > 0 && (
        <Table aria-label="Variants">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Variant</TableHeaderCell>
              <TableHeaderCell>Price</TableHeaderCell>
              <TableHeaderCell>Sold</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {variants.map((v, i) => {
              const name = variantName(shared, v.value_ids);
              const computed = computedPrice(basePrice, shared, v.value_ids);
              const patch = (p: Partial<VariantDraft>) => onChange(options, variants.map((x, j) => (j === i ? { ...x, ...p } : x)));
              return (
                <TableRow key={v.value_ids.join("|")}>
                  <TableCell className="pxl-datatable__td--nowrap" style={{ verticalAlign: "middle" }}>
                    {name}
                  </TableCell>
                  <TableCell style={{ paddingTop: "var(--mp-spacing-1)", paddingBottom: "var(--mp-spacing-1)" }}>
                    <Input
                      aria-label={`Price of ${name}`}
                      inputMode="decimal"
                      autoComplete="off"
                      prefix="Rp"
                      value={v.price ?? String(computed)}
                      // Back to the computed price when cleared.
                      onChange={(e) => {
                        const typed = cleanDecimal(e.target.value);
                        patch({ price: typed.trim() ? typed : null });
                      }}
                      style={{ maxWidth: "var(--mp-sizes-40, 160px)" }}
                    />
                  </TableCell>
                  <TableCell style={{ verticalAlign: "middle" }}>
                    <Toggle
                      aria-label={`Sell ${name}`}
                      checked={v.is_active}
                      onChange={(e) => patch({ is_active: e.target.checked })}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
