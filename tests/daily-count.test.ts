import { describe, expect, it } from "vitest";
import { attributeKey, expectedClosing, formulaOn, formulaText, varianceOf, type FormulaAttribute } from "../src/lib/daily-count";

const attrs: FormulaAttribute[] = [
  { key: "received", label: "Purchase", sign: "add" },
  { key: "rnd", label: "R&D", sign: "subtract" },
  { key: "waste", label: "Waste", sign: "subtract" },
];

describe("daily count formula", () => {
  it("expected closing = opening − sold ± attributes", () => {
    const line = { opening_qty: 420, sold_qty: 0, adjustments: { rnd: 252, waste: 42 } };
    expect(expectedClosing(line, attrs)).toBe(126);
    expect(expectedClosing({ opening_qty: 100, sold_qty: 10, adjustments: { received: 50 } }, attrs)).toBe(140);
  });

  it("variance = counted − expected closing; none without a count", () => {
    const line = { opening_qty: 100, sold_qty: 10, adjustments: {} };
    expect(varianceOf(line, attrs, 80)).toBe(-10);
    expect(varianceOf(line, attrs, null)).toBeNull();
  });

  it("with no attributes it is opening − sold", () => {
    expect(expectedClosing({ opening_qty: 50, sold_qty: 5, adjustments: { waste: 9 } }, [])).toBe(45);
  });

  it("reads the formula as text", () => {
    expect(formulaText(attrs)).toBe("Expected closing = Opening − Sold + Purchase − R&D − Waste");
  });

  it("picks the version in effect on a date", () => {
    const fs = [
      { id: "a", effective_date: "2026-08-18", attributes: attrs },
      { id: "b", effective_date: "2026-12-03", attributes: [] },
    ];
    expect(formulaOn(fs, "2026-11-30")?.id).toBe("a");
    expect(formulaOn(fs, "2026-12-03")?.id).toBe("b");
    expect(formulaOn(fs, "2026-01-01")?.id).toBe("a");
  });

  it("makes unique keys for new attributes", () => {
    expect(attributeKey("Transfer in", ["received"])).toBe("transfer_in");
    expect(attributeKey("R&D", ["r_d"])).toBe("r_d_2");
  });
});
