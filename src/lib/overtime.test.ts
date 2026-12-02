import { describe, expect, it } from "vitest";
import { overtimeMatches, pickOvertimeRule, sameOvertimeCriteria, type OvertimeCriteria } from "./overtime";

const rule = (id: string, c: Partial<OvertimeCriteria>) => ({
  id,
  department_id: null,
  job_position_id: null,
  job_level_id: null,
  employment_status_id: null,
  ...c,
});

const crew = { department_id: "mkt", job_position_id: "mkt-exec", job_level_id: "staff", employment_status_id: "ft" };

describe("overtime rules", () => {
  it("matches when every set criterion matches", () => {
    expect(overtimeMatches(rule("a", { department_id: "mkt", job_level_id: "staff" }), crew)).toBe(true);
    expect(overtimeMatches(rule("b", { department_id: "ops" }), crew)).toBe(false);
    expect(overtimeMatches(rule("all", {}), crew)).toBe(true);
  });

  it("picks the setting with the most criteria", () => {
    const rules = [
      rule("all", {}),
      rule("mkt", { department_id: "mkt" }),
      rule("mkt-staff-ft", { department_id: "mkt", job_level_id: "staff", employment_status_id: "ft" }),
      rule("mkt-staff", { department_id: "mkt", job_level_id: "staff" }),
    ];
    expect(pickOvertimeRule(rules, crew)?.id).toBe("mkt-staff-ft");
  });

  it("breaks ties by criterion order: position, level, department, type", () => {
    const rules = [rule("dept", { department_id: "mkt" }), rule("level", { job_level_id: "staff" }), rule("type", { employment_status_id: "ft" })];
    expect(pickOvertimeRule(rules, crew)?.id).toBe("level");
    expect(pickOvertimeRule([...rules, rule("pos", { job_position_id: "mkt-exec" })], crew)?.id).toBe("pos");
  });

  it("returns null when nothing matches", () => {
    expect(pickOvertimeRule([rule("ops", { department_id: "ops" })], crew)).toBeNull();
  });

  it("compares criteria", () => {
    expect(sameOvertimeCriteria(rule("a", { job_level_id: "x" }), rule("b", { job_level_id: "x" }))).toBe(true);
    expect(sameOvertimeCriteria(rule("a", { job_level_id: "x" }), rule("b", {}))).toBe(false);
  });
});
