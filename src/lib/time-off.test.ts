import { describe, expect, it } from "vitest";
import {
  addMonths,
  allowanceLabel,
  balanceFor,
  balanceMovements,
  carryOverExpiry,
  chargedDays,
  dayCount,
  eligibleFrom,
  entitlementFor,
  policyHistory,
  policyStatus,
  requestError,
  versionOn,
  type PolicyRules,
} from "./time-off";

const annual: PolicyRules & { id: string } = {
  id: "annual",
  name: "Annual leave",
  allowance_type: "yearly",
  days: 12,
  min_service_months: 12,
  prorate_first_year: false,
  carry_over_days: 0,
  carry_over_expiry_months: null,
  max_days_per_request: null,
  min_notice_days: 7,
  count_days_off: false,
  allow_half_day: false,
  employee_ids: ["rina", "new"],
};
const sick: PolicyRules & { id: string } = { ...annual, id: "sick", name: "Sick leave", allowance_type: "unlimited", days: null, min_service_months: 0, min_notice_days: 0 };
const marriage: PolicyRules & { id: string } = { ...sick, id: "marriage", name: "Marriage leave", max_days_per_request: 3 };
const maternity: PolicyRules & { id: string } = { ...sick, id: "maternity", name: "Maternity leave", max_days_per_request: 90, employee_ids: ["rina"] };

const senior = { id: "rina", join_date: "2024-01-15" };
const req = (start: string, end: string, days: number, status: "pending" | "approved" | "rejected" | "cancelled" = "approved", policy_id = "annual") => ({
  start_date: start,
  end_date: end,
  days,
  status,
  policy_id,
});

describe("time off", () => {
  it("charges every date except rostered days off", () => {
    expect(chargedDays("2026-12-07", "2026-12-13")).toBe(7);
    expect(chargedDays("2026-12-07", "2026-12-13", ["2026-12-09"])).toBe(6);
    expect(chargedDays("2026-12-09", "2026-12-09", ["2026-12-09"])).toBe(0);
    expect(chargedDays("2026-12-10", "2026-12-09")).toBe(0);
  });

  it("charges half of one date for a half day", () => {
    expect(chargedDays("2026-12-08", "2026-12-08", [], true)).toBe(0.5);
    expect(chargedDays("2026-12-09", "2026-12-09", ["2026-12-09"], true)).toBe(0);
    expect(dayCount(0.5)).toBe("0,5 days");
    expect(dayCount(1)).toBe("1 day");
  });

  it("takes a half day only where the policy allows it, and off the balance", () => {
    const args = { crew: senior, others: [], enforceNotice: false, today: "2026-12-04", start: "2026-12-08", end: "2026-12-08", days: 0.5, halfDay: true };
    expect(requestError({ ...args, policy: annual })).toMatch(/can't be taken as a half day/);
    const halfOk = { ...annual, allow_half_day: true };
    expect(requestError({ ...args, policy: halfOk })).toBeNull();
    expect(requestError({ ...args, policy: halfOk, end: "2026-12-09" })).toMatch(/half day is one date/);
    expect(balanceFor(halfOk, senior, [req("2026-12-08", "2026-12-08", 0.5)], 2026, "2026-12-10").remaining).toBe(11.5);
  });

  it("picks the version in effect on a date, and labels each one", () => {
    const versions = [{ effective_date: "2026-01-01", n: 1 }, { effective_date: "2026-07-01", n: 2 }, { effective_date: "2027-01-01", n: 3 }];
    expect(versionOn(versions, "2026-06-30")?.n).toBe(1);
    expect(versionOn(versions, "2026-07-01")?.n).toBe(2);
    expect(versionOn(versions, "2025-05-05")?.n).toBe(1); // before any: the earliest
    expect(policyHistory(versions, "2026-12-04").map((r) => [r.start, r.end, r.status])).toEqual([
      ["2026-01-01", "2026-06-30", "inactive"],
      ["2026-07-01", "2026-12-31", "active"],
      ["2027-01-01", null, "future"],
    ]);
  });

  it("gives a policy one status: inactive, future or active", () => {
    expect(policyStatus({ active: true, first_effective_date: "2026-01-01" }, "2026-12-04")).toBe("active");
    expect(policyStatus({ active: true, first_effective_date: "2027-01-01" }, "2026-12-04")).toBe("future");
    expect(policyStatus({ active: false, first_effective_date: "2027-01-01" }, "2026-12-04")).toBe("inactive");
  });

  it("refuses leave that starts before the policy takes effect", () => {
    const args = { crew: senior, others: [], enforceNotice: false, today: "2026-12-04", days: 1 };
    const next = { ...sick, first_effective_date: "2027-01-01" };
    expect(requestError({ ...args, policy: next, start: "2026-12-20", end: "2026-12-20" })).toMatch(/takes effect on 1 Jan 2027/);
    expect(requestError({ ...args, policy: next, start: "2027-01-05", end: "2027-01-05" })).toBeNull();
  });

  it("adds months without spilling into the next month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2025-12-04", 12)).toBe("2026-12-04");
  });

  it("makes a crew wait out the minimum service", () => {
    expect(eligibleFrom(annual, { join_date: "2026-03-10" })).toBe("2027-03-10");
    expect(eligibleFrom(sick, { join_date: "2026-03-10" })).toBeNull();
    expect(eligibleFrom(annual, { join_date: null })).toBeNull();
  });

  it("labels the allowance", () => {
    expect(allowanceLabel(annual)).toBe("12 days a year");
    expect(allowanceLabel(marriage)).toBe("Up to 3 days per request");
    expect(allowanceLabel({ ...marriage, max_days_per_request: 1 })).toBe("Up to 1 day per request");
    expect(allowanceLabel(sick)).toBe("No limit");
  });

  it("works out a yearly balance from approved and pending requests of that year", () => {
    const b = balanceFor(annual, senior, [req("2026-02-02", "2026-02-04", 3), req("2026-06-01", "2026-06-02", 2, "pending"), req("2026-07-01", "2026-07-01", 1, "rejected"), req("2025-12-30", "2026-01-02", 4)], 2026, "2026-12-04");
    expect(b).toEqual({ entitled: 12, carried: 0, adjusted: 0, used: 3, pending: 2, remaining: 7 });
  });

  it("gives no yearly allowance before the crew is eligible", () => {
    const junior = { id: "new", join_date: "2026-03-10" };
    expect(entitlementFor(annual, junior, 2026)).toBe(0);
    expect(entitlementFor(annual, junior, 2027)).toBe(12);
  });

  it("only counts usage on a policy without a yearly allowance", () => {
    expect(balanceFor(sick, senior, [req("2026-02-02", "2026-02-03", 2)], 2026, "2026-12-04")).toEqual({ entitled: null, carried: 0, adjusted: 0, used: 2, pending: 0, remaining: null });
  });

  it("prorates the first year from the month the crew starts to count", () => {
    const prorated = { ...annual, prorate_first_year: true };
    // Eligible from 10 Mar 2027: March to December is 10 of 12 months.
    expect(entitlementFor(prorated, { id: "new", join_date: "2026-03-10" }, 2027)).toBe(10);
    expect(entitlementFor(prorated, { id: "new", join_date: "2026-03-10" }, 2028)).toBe(12);
    // No waiting period: counted from the join date, rounded up (12 × 5/12).
    expect(entitlementFor({ ...prorated, min_service_months: 0 }, { id: "new", join_date: "2026-08-20" }, 2026)).toBe(5);
    expect(entitlementFor({ ...prorated, days: 14, min_service_months: 0 }, { id: "new", join_date: "2026-08-20" }, 2026)).toBe(6);
  });

  it("carries unused days into the next year, up to the cap", () => {
    const carry = { ...annual, carry_over_days: 5 };
    const lastYear = [req("2025-05-05", "2025-05-08", 4)]; // 8 of 12 left
    expect(balanceFor(carry, senior, lastYear, 2026, "2026-02-01")).toMatchObject({ entitled: 12, carried: 5, remaining: 17 });
    expect(balanceFor(carry, senior, [req("2025-05-05", "2025-05-14", 10)], 2026, "2026-02-01").carried).toBe(2);
    expect(balanceFor(annual, senior, lastYear, 2026, "2026-02-01").carried).toBe(0);
  });

  it("lapses carried days after the expiry month, keeping the ones already taken", () => {
    const carry = { ...annual, carry_over_days: 5, carry_over_expiry_months: 3 };
    expect(carryOverExpiry(carry, 2026)).toBe("2026-03-31");
    expect(carryOverExpiry({ carry_over_expiry_months: null }, 2026)).toBeNull();
    const taken = [req("2026-02-02", "2026-02-03", 2)];
    expect(balanceFor(carry, senior, taken, 2026, "2026-03-31")).toMatchObject({ carried: 5, used: 2, remaining: 15 });
    // From April the three untaken carried days are gone.
    expect(balanceFor(carry, senior, taken, 2026, "2026-04-01")).toMatchObject({ carried: 2, used: 2, remaining: 12 });
    expect(balanceFor(carry, senior, [], 2026, "2026-04-01")).toMatchObject({ carried: 0, remaining: 12 });
  });

  it("lists how a balance moved, ending on the remaining balance", () => {
    const carry = { ...annual, carry_over_days: 5, carry_over_expiry_months: 3 };
    const requests = [
      req("2025-05-05", "2025-05-08", 4), // last year: 8 left, 5 carried
      req("2026-02-02", "2026-02-03", 2),
      req("2026-06-08", "2026-06-10", 3),
      req("2026-12-21", "2026-12-21", 1, "pending"),
      req("2026-07-01", "2026-07-01", 1, "rejected"),
    ];
    const rows = balanceMovements(carry, senior, requests, 2026, "2026-12-04");
    expect(rows.map((r) => [r.date, r.kind, r.change, r.balance])).toEqual([
      ["2026-01-01", "allowance", 12, 12],
      ["2026-01-01", "carry_over", 5, 17],
      ["2026-02-02", "taken", -2, 15],
      ["2026-03-31", "expired", -3, 12],
      ["2026-06-08", "taken", -3, 9],
      ["2026-12-21", "pending", -1, 8],
    ]);
    expect(rows.at(-1)?.balance).toBe(balanceFor(carry, senior, requests, 2026, "2026-12-04").remaining);
    // Before the expiry nothing has lapsed yet.
    expect(balanceMovements(carry, senior, requests, 2026, "2026-03-01").some((r) => r.kind === "expired")).toBe(false);
    expect(balanceMovements(sick, senior, requests, 2026, "2026-12-04")).toEqual([]);
  });

  it("starts a prorated first year on the day the crew starts to count", () => {
    const prorated = { ...annual, prorate_first_year: true };
    const rows = balanceMovements(prorated, { id: "new", join_date: "2026-03-10" }, [], 2027, "2027-06-01");
    expect(rows).toEqual([{ date: "2027-03-10", kind: "allowance", label: "2027 allowance, prorated", change: 10, balance: 10 }]);
  });

  it("adds and takes off days through manual adjustments", () => {
    const adjustments = [
      { adjustment_date: "2026-01-05", days: 3, note: "Opening balance" },
      { adjustment_date: "2026-09-01", days: -1, note: "Correction" },
      { adjustment_date: "2025-06-01", days: 5, note: "Last year" },
    ];
    const taken = [req("2026-02-02", "2026-02-03", 2)];
    expect(balanceFor(annual, senior, taken, 2026, "2026-12-04", adjustments)).toMatchObject({ entitled: 12, adjusted: 2, used: 2, remaining: 12 });
    const rows = balanceMovements(annual, senior, taken, 2026, "2026-12-04", adjustments);
    expect(rows.map((r) => [r.date, r.kind, r.change, r.balance])).toEqual([
      ["2026-01-01", "allowance", 12, 12],
      ["2026-01-05", "adjustment", 3, 15],
      ["2026-02-02", "taken", -2, 13],
      ["2026-09-01", "adjustment", -1, 12],
    ]);
    expect(rows[1].label).toBe("Adjustment: Opening balance");
    // Last year's adjustment counts toward what is carried over.
    expect(balanceFor({ ...annual, carry_over_days: 20 }, senior, [], 2026, "2026-02-01", adjustments).carried).toBe(17);
    // A request can use adjusted days.
    const args = { crew: senior, others: [req("2026-03-02", "2026-03-13", 12)], enforceNotice: false, today: "2026-01-10", policy: annual };
    expect(requestError({ ...args, start: "2026-05-04", end: "2026-05-05", days: 2 })).toMatch(/0 days left/);
    expect(requestError({ ...args, start: "2026-05-04", end: "2026-05-05", days: 2, adjustments })).toBeNull();
  });

  it("checks a request against the balance on the day the leave starts", () => {
    const carry = { ...annual, id: "annual", carry_over_days: 5, carry_over_expiry_months: 3 };
    const args = { crew: senior, others: [], enforceNotice: false, today: "2026-01-10" };
    expect(requestError({ ...args, policy: carry, start: "2026-03-02", end: "2026-03-18", days: 15 })).toBeNull();
    expect(requestError({ ...args, policy: carry, start: "2026-04-06", end: "2026-04-22", days: 15 })).toMatch(/12 days left in 2026/);
  });

  const base = { crew: senior, others: [], enforceNotice: true, today: "2026-12-04" };

  it("accepts a request inside the rules", () => {
    expect(requestError({ ...base, policy: annual, start: "2026-12-14", end: "2026-12-16", days: 3 })).toBeNull();
  });

  it("holds a crew to the notice, but not HR", () => {
    const late = { ...base, policy: annual, start: "2026-12-08", end: "2026-12-08", days: 1 };
    expect(requestError(late)).toMatch(/at least 7 days ahead/);
    expect(requestError({ ...late, enforceNotice: false })).toBeNull();
  });

  it("refuses more than the balance", () => {
    const others = [req("2026-03-02", "2026-03-11", 10)];
    expect(requestError({ ...base, policy: annual, others, start: "2026-12-14", end: "2026-12-16", days: 3 })).toMatch(/2 days left in 2026/);
  });

  it("refuses overlapping time off, whatever the policy", () => {
    const others = [req("2026-12-15", "2026-12-15", 1, "pending", "sick")];
    expect(requestError({ ...base, policy: annual, others, start: "2026-12-14", end: "2026-12-16", days: 3 })).toMatch(/already time off/);
    const cancelled = [req("2026-12-15", "2026-12-15", 1, "cancelled", "sick")];
    expect(requestError({ ...base, policy: annual, others: cancelled, start: "2026-12-14", end: "2026-12-16", days: 3 })).toBeNull();
  });

  it("caps a per-request policy and checks who it is assigned to", () => {
    expect(requestError({ ...base, policy: marriage, start: "2026-12-14", end: "2026-12-17", days: 4 })).toMatch(/up to 3 days per request/);
    expect(requestError({ ...base, policy: maternity, crew: { ...senior, id: "budi" }, start: "2026-12-14", end: "2026-12-20", days: 7 })).toMatch(/not assigned to this crew/);
    expect(requestError({ ...base, policy: maternity, start: "2026-12-14", end: "2026-12-20", days: 7 })).toBeNull();
  });

  it("refuses a request made only of days off, and a new joiner's annual leave", () => {
    expect(requestError({ ...base, policy: sick, start: "2026-12-09", end: "2026-12-09", days: 0 })).toMatch(/rostered days off/);
    expect(requestError({ ...base, policy: annual, crew: { id: "new", join_date: "2026-06-01" }, start: "2026-12-14", end: "2026-12-14", days: 1 })).toMatch(/after 12 months of service/);
  });
});
