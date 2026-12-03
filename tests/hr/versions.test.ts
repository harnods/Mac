import { describe, expect, it } from "vitest";
import { activeSettingsVersion, settingsHistory } from "../../src/lib/payroll-settings";
import { activeVersion, componentHistory } from "../../src/lib/payroll-component";
import {
  activeOvertimeVersion,
  overtimeAppliesTo,
  overtimeCapLabel,
  overtimeCriteriaRows,
  overtimeHistory,
  overtimeMatches,
  pickOvertimeRule,
  sameOvertimeCriteria,
  type OvertimeCriteria,
  type OvertimeCriteriaOptions,
} from "../../src/lib/overtime";

// Payroll settings, payroll components and overtime settings all version the
// same way: a version runs from its effective date to the day before the next.
type V = { id: string; effective_date: string };
const v = (id: string, effective_date: string) => ({ id, effective_date });

const builders = {
  "payroll settings": {
    history: (vs: V[], today: string) => settingsHistory(vs as never, today),
    active: (vs: V[], today: string) => activeSettingsVersion(vs as never, today) as V | null,
  },
  "payroll component": {
    history: (vs: V[], today: string) => componentHistory(vs as never, today),
    active: (vs: V[], today: string) => activeVersion(vs as never, today) as V | null,
  },
  "overtime setting": {
    history: (vs: V[], today: string) => overtimeHistory(vs as never, today),
    active: (vs: V[], today: string) => activeOvertimeVersion(vs as never, today) as V | null,
  },
};

for (const [name, { history, active }] of Object.entries(builders)) {
  describe(`${name} versions`, () => {
    const versions = [v("c", "2027-01-01"), v("a", "2026-01-01"), v("b", "2026-03-01")]; // unsorted on purpose

    it("sorts by effective date and ends each version the day before the next", () => {
      const rows = history(versions, "2026-02-10");
      expect(rows.map((r) => [r.version.id, r.start, r.end])).toEqual([
        ["a", "2026-01-01", "2026-02-28"], // month end
        ["b", "2026-03-01", "2026-12-31"], // year end
        ["c", "2027-01-01", null],
      ]);
    });

    it("has exactly one active version on any day from the first effective date", () => {
      for (const today of ["2026-01-01", "2026-02-28", "2026-03-01", "2026-12-31", "2027-01-01", "2030-06-15"]) {
        expect(history(versions, today).filter((r) => r.active), today).toHaveLength(1);
      }
    });

    it("switches on the effective date itself", () => {
      expect((active(versions, "2026-02-28") as V).id).toBe("a");
      expect((active(versions, "2026-03-01") as V).id).toBe("b");
      expect((active(versions, "2026-12-31") as V).id).toBe("b");
      expect((active(versions, "2027-01-01") as V).id).toBe("c");
    });

    it("falls back to the earliest version before any is in effect", () => {
      expect(history(versions, "2025-12-31").some((r) => r.active)).toBe(false);
      expect((active(versions, "2025-12-31") as V).id).toBe("a");
    });

    it("is null with no versions", () => {
      expect(active([], "2026-01-01")).toBeNull();
      expect(history([], "2026-01-01")).toEqual([]);
    });

    it("ends before a leap day correctly", () => {
      const rows = history([v("a", "2028-01-01"), v("b", "2028-03-01")], "2028-02-29");
      expect(rows[0].end).toBe("2028-02-29");
      expect(rows[0].active).toBe(true);
    });

    it("does not change the list it was given", () => {
      const input = [...versions];
      history(input, "2026-02-10");
      expect(input.map((x) => x.id)).toEqual(["c", "a", "b"]);
    });
  });
}

describe("overtime cap label", () => {
  it("shows the cap, or No cap", () => {
    expect(overtimeCapLabel({ cap_hours: true, max_hours_per_day: 4.5 } as never)).toBe("Max 4.5 hrs/day");
    expect(overtimeCapLabel({ cap_hours: false, max_hours_per_day: 4 } as never)).toBe("No cap");
  });
});

describe("overtime setting criteria: edge cases", () => {
  const rule = (id: string, c: Partial<OvertimeCriteria> = {}) => ({
    id,
    department_id: null,
    job_position_id: null,
    job_level_id: null,
    employment_status_id: null,
    ...c,
  });
  const options: OvertimeCriteriaOptions = {
    department_id: [{ id: "mkt", name: "Marketing" }],
    job_position_id: [{ id: "barista", name: "Barista" }],
    job_level_id: [{ id: "staff", name: "Staff" }],
    employment_status_id: [{ id: "ft", name: "Full-time" }],
  };

  it("does not match a crew missing the criterion", () => {
    expect(overtimeMatches(rule("a", { department_id: "mkt" }), {})).toBe(false);
    expect(overtimeMatches(rule("a", { department_id: "mkt" }), { department_id: null })).toBe(false);
  });

  it("matches any crew, even one with nothing set, when it has no criteria", () => {
    expect(overtimeMatches(rule("all"), {})).toBe(true);
  });

  it("returns null with no settings at all", () => {
    expect(pickOvertimeRule([], { department_id: "mkt" })).toBeNull();
  });

  it("keeps the first of two settings with identical criteria", () => {
    const rules = [rule("first", { department_id: "mkt" }), rule("second", { department_id: "mkt" })];
    expect(pickOvertimeRule(rules, { department_id: "mkt" })?.id).toBe("first");
  });

  it("prefers more criteria over a higher-priority single criterion", () => {
    const rules = [rule("pos", { job_position_id: "barista" }), rule("dept+type", { department_id: "mkt", employment_status_id: "ft" })];
    const crew = { job_position_id: "barista", department_id: "mkt", employment_status_id: "ft" };
    expect(pickOvertimeRule(rules, crew)?.id).toBe("dept+type");
  });

  it("treats null and a missing criterion as the same", () => {
    expect(sameOvertimeCriteria(rule("a"), { department_id: undefined } as never)).toBe(true);
    expect(sameOvertimeCriteria(rule("a", { job_level_id: "staff" }), rule("b"))).toBe(false);
  });

  it("describes who it applies to", () => {
    expect(overtimeAppliesTo(rule("all"), options)).toBe("All crew");
    expect(overtimeAppliesTo(rule("a", { department_id: "mkt", job_level_id: "staff" }), options)).toBe("Department: Marketing · Job level: Staff");
    expect(overtimeAppliesTo(rule("a", { department_id: "deleted" }), options)).toBe("Department: —");
  });

  it("lists every criterion, with All … for the unused ones", () => {
    expect(overtimeCriteriaRows(rule("a", { job_position_id: "barista" }), options)).toEqual([
      { label: "Department", value: "All departments" },
      { label: "Job position", value: "Barista" },
      { label: "Job level", value: "All job levels" },
      { label: "Employment type", value: "All employment types" },
    ]);
  });
});
