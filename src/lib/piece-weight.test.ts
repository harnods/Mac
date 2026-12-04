import { describe, expect, it } from "vitest";
import { convertByPieceWeight } from "./units";

describe("piece weight", () => {
  it("turns a weighed result into pieces", () => {
    expect(convertByPieceWeight(1.2, "kg", "pcs", 30, "g")).toBeCloseTo(40);
  });
  it("turns counted pieces into a weight", () => {
    expect(convertByPieceWeight(9, "pcs", "g", 210, "g")).toBe(1890);
    expect(convertByPieceWeight(9, "pcs", "kg", 210, "g")).toBeCloseTo(1.89);
  });
  it("needs a piece weight and one weighed side", () => {
    expect(convertByPieceWeight(9, "pcs", "g", null, "g")).toBeNull();
    expect(convertByPieceWeight(10, "pcs", "pack", 60, "g")).toBeNull();
  });
});
