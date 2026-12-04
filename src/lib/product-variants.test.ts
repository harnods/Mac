import { describe, expect, it } from "vitest";
import { combinations, syncVariants, variantKey, variantName, variantPrice, variantValues, type ProductOption } from "./product-variants";

const options: ProductOption[] = [
  { id: "t", name: "Temperature", values: [{ id: "hot", name: "Hot" }, { id: "iced", name: "Iced" }] },
  { id: "s", name: "Size", values: [{ id: "sm", name: "Small" }, { id: "lg", name: "Large" }] },
];

describe("product variants", () => {
  it("makes every combination of the attributes, in attribute order", () => {
    expect(combinations(options)).toEqual([
      ["hot", "sm"], ["hot", "lg"],
      ["iced", "sm"], ["iced", "lg"],
    ]);
  });

  it("has no variants without attributes or options", () => {
    expect(combinations([])).toEqual([]);
    expect(combinations([{ id: "t", name: "Temperature", values: [] }])).toEqual([]);
  });

  it("skips an attribute that has no options yet", () => {
    expect(combinations([options[0], { id: "x", name: "Sugar", values: [] }])).toEqual([["hot"], ["iced"]]);
  });

  it("names a variant by its options", () => {
    expect(variantName(options, ["iced", "lg"])).toBe("Iced, Large");
    expect(variantValues(options, ["iced", "lg"])).toEqual(["Iced", "Large"]);
  });

  it("prices every variant the same, or each at its own price", () => {
    expect(variantPrice(25000, false, { price: 32000 })).toBe(25000);
    expect(variantPrice(25000, true, { price: 32000 })).toBe(32000);
    expect(variantPrice(25000, true, { price: null })).toBe(25000);
  });

  it("keeps an existing combination's id, price and on/off when the attributes change", () => {
    const existing = [
      { id: "v1", value_ids: ["lg", "iced"], price: 32000, is_active: true },
      { id: "v2", value_ids: ["hot", "sm"], price: null, is_active: false },
      { id: "gone", value_ids: ["hot", "xl"], price: null, is_active: true },
    ];
    const next = syncVariants(options, existing);
    expect(next).toHaveLength(4);
    expect(next.find((v) => variantKey(v.value_ids) === variantKey(["iced", "lg"]))).toMatchObject({ id: "v1", price: 32000, value_ids: ["iced", "lg"] });
    expect(next.find((v) => v.id === "v2")).toMatchObject({ is_active: false });
    expect(next.find((v) => v.id === "gone")).toBeUndefined();
    expect(next.find((v) => variantKey(v.value_ids) === variantKey(["hot", "lg"]))).toMatchObject({ price: null, is_active: true });
  });
});
