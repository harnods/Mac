import { describe, expect, it } from "vitest";
import { combinations, computedPrice, syncVariants, variantKey, variantName, variantPrice, type ProductOption } from "./product-variants";

const options: ProductOption[] = [
  { id: "t", name: "Temperature", values: [{ id: "hot", name: "Hot", price_delta: 0 }, { id: "iced", name: "Iced", price_delta: 3000 }] },
  { id: "s", name: "Size", values: [{ id: "kids", name: "Kids", price_delta: -5000 }, { id: "reg", name: "Regular", price_delta: 0 }, { id: "lg", name: "Large", price_delta: 5000 }] },
];

describe("product variants", () => {
  it("makes every combination, in option order", () => {
    expect(combinations(options)).toEqual([
      ["hot", "kids"], ["hot", "reg"], ["hot", "lg"],
      ["iced", "kids"], ["iced", "reg"], ["iced", "lg"],
    ]);
  });

  it("has no variants without options or values", () => {
    expect(combinations([])).toEqual([]);
    expect(combinations([{ id: "t", name: "Temperature", values: [] }])).toEqual([]);
  });

  it("skips an option that has no values yet", () => {
    expect(combinations([options[0], { id: "x", name: "Sugar", values: [] }])).toEqual([["hot"], ["iced"]]);
  });

  it("names a variant by its values", () => {
    expect(variantName(options, ["iced", "lg"])).toBe("Iced, Large");
  });

  it("prices from the product price plus the differences, never below zero", () => {
    expect(computedPrice(25000, options, ["iced", "lg"])).toBe(33000);
    expect(computedPrice(25000, options, ["hot", "kids"])).toBe(20000);
    expect(computedPrice(2000, options, ["hot", "kids"])).toBe(0);
  });

  it("uses a variant's own price when it has one", () => {
    expect(variantPrice(25000, options, { value_ids: ["iced", "lg"], price: 32000 })).toBe(32000);
    expect(variantPrice(25000, options, { value_ids: ["iced", "lg"], price: null })).toBe(33000);
  });

  it("keeps an existing combination's id, price and on/off when the options change", () => {
    const existing = [
      { id: "v1", value_ids: ["lg", "iced"], price: 32000, is_active: true },
      { id: "v2", value_ids: ["hot", "kids"], price: null, is_active: false },
      { id: "gone", value_ids: ["hot", "xl"], price: null, is_active: true },
    ];
    const next = syncVariants(options, existing);
    expect(next).toHaveLength(6);
    expect(next.find((v) => variantKey(v.value_ids) === variantKey(["iced", "lg"]))).toMatchObject({ id: "v1", price: 32000, value_ids: ["iced", "lg"] });
    expect(next.find((v) => v.id === "v2")).toMatchObject({ is_active: false });
    expect(next.find((v) => v.id === "gone")).toBeUndefined();
    expect(next.find((v) => variantKey(v.value_ids) === variantKey(["hot", "reg"]))).toMatchObject({ price: null, is_active: true });
  });
});
