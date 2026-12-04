"use client";

import {
  Button,
  FormControl,
  FormRow,
  Icon,
  Input,
  InputTag,
  Radio,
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
import { CircleMinus, Plus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { CreatableCombobox } from "./creatable-combobox";
import {
  MAX_OPTIONS,
  MAX_VALUES,
  syncVariants,
  variantKey,
  variantValues,
  type ProductOption,
  type ProductVariant,
} from "@/lib/product-variants";

/** What the form edits: an attribute and its options, and each combination's price as typed text. */
export type OptionDraft = { id: string; name: string; values: { id: string; name: string }[] };
export type VariantDraft = { id?: string; value_ids: string[]; price: string; is_active: boolean };
export type VariantErrors = Record<string, string>;

const newOption = (): OptionDraft => ({ id: crypto.randomUUID(), name: "", values: [] });

export function optionDrafts(options: ProductOption[]): OptionDraft[] {
  return options.map((o) => ({ id: o.id, name: o.name, values: o.values.map((v) => ({ id: v.id, name: v.name })) }));
}

export function variantDrafts(variants: ProductVariant[]): VariantDraft[] {
  return variants.map((v) => ({ ...v, price: v.price == null ? "" : String(v.price) }));
}

/** The variants for the current attributes, keeping each combination's price and on/off. */
export function syncDrafts(options: OptionDraft[], variants: VariantDraft[], newPrice: string): VariantDraft[] {
  const prices = new Map(variants.map((v) => [variantKey(v.value_ids), v.price]));
  return syncVariants(
    options,
    variants.map((v) => ({ ...v, price: null })),
  ).map((v) => ({ ...v, price: prices.get(variantKey(v.value_ids)) ?? newPrice }));
}

/** Required: every attribute has a name and an option; with a price per variant, every sold variant has one. */
export function validateVariants(options: OptionDraft[], variants: VariantDraft[], priceEach: boolean): VariantErrors {
  const errors: VariantErrors = {};
  for (const o of options) {
    if (!o.name.trim()) errors[o.id] = "You must fill in attribute name";
    if (o.values.length === 0) errors[`${o.id}:values`] = "You must add at least one option";
  }
  if (priceEach) {
    for (const v of variants) if (v.is_active && !v.price.trim()) errors[variantKey(v.value_ids)] = "You must fill in price";
  }
  return errors;
}

/**
 * Variants in the product form (owner, 2026-12-04): up to three attributes
 * (Temperature, Size), each with its options as tags, then every combination
 * in a table, one column per attribute, with its price (when priced per
 * variant) and whether it is sold.
 */
export function ProductVariantsEditor({
  options,
  variants,
  priceEach,
  sellPrice,
  attributeNames,
  errors,
  onChange,
  onPriceEachChange,
}: {
  options: OptionDraft[];
  variants: VariantDraft[];
  priceEach: boolean;
  /** The product's selling price as typed: a new variant's starting price. */
  sellPrice: string;
  /** Attribute names used on other products. */
  attributeNames: string[];
  errors: VariantErrors;
  onChange: (options: OptionDraft[], variants: VariantDraft[]) => void;
  onPriceEachChange: (each: boolean) => void;
}) {
  const setOptions = (next: OptionDraft[]) => onChange(next, syncDrafts(next, variants, sellPrice));
  const patchOption = (id: string, patch: Partial<OptionDraft>) =>
    setOptions(options.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const nameChoices = [...new Set([...attributeNames, ...options.map((o) => o.name).filter(Boolean)])].map((n) => ({
    value: n,
    label: n,
  }));
  const priceErrors = variants.some((v) => errors[variantKey(v.value_ids)]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
      {options.map((o, oi) => (
        <div key={o.id} style={{ display: "flex", alignItems: "flex-start", gap: "var(--mp-spacing-2)" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <FormRow>
              <FormControl
                label="Attribute name"
                htmlFor={`attribute-${o.id}`}
                isRequired
                isInvalid={!!errors[o.id]}
                errorMessage={errors[o.id]}
              >
                <CreatableCombobox
                  id={`attribute-${o.id}`}
                  options={nameChoices.filter((c) => c.value === o.name || !options.some((x) => x.name === c.value))}
                  value={o.name || null}
                  onChange={(v) => patchOption(o.id, { name: v ?? "" })}
                  onCreate={async (text) => ({ value: text.trim() })}
                  createLabel={(text) => `Add “${text}”`}
                  placeholder="Select attribute"
                  isInvalid={!!errors[o.id]}
                />
              </FormControl>
              <FormControl
                label="Options"
                htmlFor={`options-${o.id}`}
                isRequired
                isInvalid={!!errors[`${o.id}:values`]}
                errorMessage={errors[`${o.id}:values`]}
                helpText={oi === 0 && !errors[`${o.id}:values`] ? "Press Enter after each option." : undefined}
              >
                <InputTag
                  id={`options-${o.id}`}
                  tagSize="md"
                  isInvalid={!!errors[`${o.id}:values`]}
                  value={o.values.map((v) => v.name)}
                  onChange={(names) =>
                    patchOption(o.id, {
                      // An option keeps its id while its name stays, so its variants keep theirs.
                      values: names
                        .slice(0, MAX_VALUES)
                        .map((n) => o.values.find((v) => v.name === n) ?? { id: crypto.randomUUID(), name: n }),
                    })
                  }
                />
              </FormControl>
            </FormRow>
          </div>
          {/* Level with the inputs, under their labels. */}
          <div style={{ paddingTop: "var(--mp-spacing-6)" }}>
            <Tooltip content="Remove attribute">
              <Button
                type="button"
                variant="ghost"
                iconOnly
                aria-label={`Remove ${o.name || "attribute"}`}
                onClick={() => setOptions(options.filter((x) => x.id !== o.id))}
              >
                <Icon size="sm">
                  <CircleMinus />
                </Icon>
              </Button>
            </Tooltip>
          </div>
        </div>
      ))}

      {options.length < MAX_OPTIONS && (
        <div>
          <Button
            type="button"
            variant="ghost"
            leftIcon={<Plus size={20} aria-hidden="true" />}
            onClick={() => setOptions([...options, newOption()])}
          >
            Add variant
          </Button>
        </div>
      )}

      {variants.length > 0 && (
        <>
          <FormControl label="Price">
            <div style={{ display: "flex", gap: "var(--mp-spacing-6)" }}>
              <Radio
                name="variant_price_mode"
                value="same"
                label="Same price for all variants"
                checked={!priceEach}
                onChange={() => onPriceEachChange(false)}
              />
              <Radio
                name="variant_price_mode"
                value="each"
                label="Price per variant"
                checked={priceEach}
                onChange={() => {
                  onPriceEachChange(true);
                  // Start each variant from the selling price.
                  onChange(options, variants.map((v) => (v.price.trim() ? v : { ...v, price: sellPrice })));
                }}
              />
            </div>
          </FormControl>

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-2)" }}>
            <Table aria-label="Variants" boxed>
              <TableHead>
                <TableRow>
                  {options.map((o, i) => (
                    <TableHeaderCell key={o.id}>{o.name || `Attribute ${i + 1}`}</TableHeaderCell>
                  ))}
                  {priceEach && <TableHeaderCell>Price</TableHeaderCell>}
                  {/* The toggle hugs the right edge. */}
                  <TableHeaderCell aria-label="Sold" style={{ width: "1%" }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {variants.map((v, i) => {
                  const names = variantValues(options, v.value_ids);
                  const label = names.join(", ");
                  const key = variantKey(v.value_ids);
                  const patch = (p: Partial<VariantDraft>) =>
                    onChange(options, variants.map((x, j) => (j === i ? { ...x, ...p } : x)));
                  return (
                    <TableRow key={key}>
                      {names.map((n, j) => (
                        <TableCell key={j} className="pxl-datatable__td--nowrap" style={{ verticalAlign: "middle" }}>
                          {n}
                        </TableCell>
                      ))}
                      {priceEach && (
                        <TableCell style={{ paddingTop: "var(--mp-spacing-1)", paddingBottom: "var(--mp-spacing-1)" }}>
                          <Input
                            aria-label={`Price of ${label}`}
                            inputMode="decimal"
                            autoComplete="off"
                            prefix="Rp"
                            isInvalid={!!errors[key]}
                            value={v.price}
                            onChange={(e) => patch({ price: cleanDecimal(e.target.value) })}
                            style={{ maxWidth: "var(--mp-sizes-40, 160px)" }}
                          />
                        </TableCell>
                      )}
                      <TableCell align="right" style={{ verticalAlign: "middle" }}>
                        <Toggle aria-label={`Sell ${label}`} checked={v.is_active} onChange={(e) => patch({ is_active: e.target.checked })} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {priceErrors && (
              <Text size="body-small" style={{ color: "var(--mp-colors-text-danger)" }}>
                You must fill in the price of every variant that is sold.
              </Text>
            )}
          </div>
        </>
      )}
    </div>
  );
}
