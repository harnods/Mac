import { describe, expect, it } from "vitest";
import { crewHasLeft, jakartaToday } from "./crew-access";

const base = { active: true, inactive_date: null, termination_date: null, last_day: null };

describe("crewHasLeft", () => {
  it("keeps an active crew", () => expect(crewHasLeft(base, "2026-12-02")).toBe(false));
  it("allows a resigned crew through their last day", () => {
    const e = { ...base, termination_date: "2026-11-30", last_day: "2026-12-02" };
    expect(crewHasLeft(e, "2026-12-02")).toBe(false);
    expect(crewHasLeft(e, "2026-12-03")).toBe(true);
  });
  it("falls back to the termination date without a last day", () => {
    expect(crewHasLeft({ ...base, termination_date: "2026-12-01" }, "2026-12-02")).toBe(true);
  });
  it("blocks an inactive crew from the effective date", () => {
    const e = { ...base, active: false, inactive_date: "2026-12-05" };
    expect(crewHasLeft(e, "2026-12-04")).toBe(false);
    expect(crewHasLeft(e, "2026-12-05")).toBe(true);
    expect(crewHasLeft({ ...base, active: false }, "2026-12-02")).toBe(true);
  });
});

describe("jakartaToday", () => {
  it("uses Asia/Jakarta", () => expect(jakartaToday(new Date("2026-12-01T18:30:00Z"))).toBe("2026-12-02"));
});
