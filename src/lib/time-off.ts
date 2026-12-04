// Pure time off rules: how many days a request charges, who may take a policy,
// and what is left of a yearly allowance. Kept free of DB/Supabase so the back
// office, the crew app and the tests all work from the same numbers.

import type { TimeOffAllowanceType, TimeOffStatus } from "@/lib/supabase/types";

export type PolicyRules = {
  name: string;
  allowance_type: TimeOffAllowanceType;
  /** Days per calendar year; null when unlimited. */
  days: number | null;
  min_service_months: number;
  prorate_first_year: boolean;
  /** Unused days moved into the next year, at most this many. 0: none. */
  carry_over_days: number;
  /** Carried days lapse at the end of this month of the new year. Null: never. */
  carry_over_expiry_months: number | null;
  max_days_per_request: number | null;
  min_notice_days: number;
  /** Charge rostered days off inside the range too. */
  count_days_off: boolean;
  /** Crew may ask for half a day. */
  allow_half_day: boolean;
  /** The crew assigned to it: only they can take it. */
  employee_ids: string[];
  /** When the policy first takes effect; leave can't start before it. */
  first_effective_date?: string;
};

export type CrewFacts = { id: string; join_date: string | null };

/** Whether a crew is among the people a policy is for. */
export function policyApplies(policy: Pick<PolicyRules, "employee_ids">, crew: Pick<CrewFacts, "id">): boolean {
  return policy.employee_ids.includes(crew.id);
}

/** The parts of a request the balance needs. */
export type RequestFacts = { start_date: string; end_date: string; days: number; status: TimeOffStatus };

/** A manual change to a balance: days added (+) or taken off (−) on a date. */
export type AdjustmentFacts = { adjustment_date: string; days: number; note?: string | null };

export const TIME_OFF_STATUS_LABEL: Record<TimeOffStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const day = (iso: string) => iso.slice(0, 10);
const pad = (n: number) => String(n).padStart(2, "0");
const toUTC = (iso: string) => {
  const [y, m, d] = day(iso).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUTC = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

/** Today's date in Jakarta, YYYY-MM-DD. */
export function todayJakarta(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/** Every date from start to end, inclusive. Empty when end is before start. */
export function eachDate(start: string, end: string): string[] {
  const out: string[] = [];
  for (let t = toUTC(start); t <= toUTC(end); t += 86400000) out.push(fromUTC(t));
  return out;
}

/** Whole days from one date to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to) - toUTC(from)) / 86400000);
}

/**
 * Days a request charges: every date in the range except the given days off
 * (the crew's rostered days off, unless the policy counts them). A crew on a
 * six-day roster who takes a week off uses six days.
 */
export function chargedDays(start: string, end: string, daysOff: Iterable<string> = [], halfDay = false): number {
  const off = new Set([...daysOff].map(day));
  const count = eachDate(start, end).filter((d) => !off.has(d)).length;
  // Half a day is half of its one date (nothing when that date is a day off).
  return halfDay ? Math.min(count, 1) / 2 : count;
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return day(aStart) <= day(bEnd) && day(bStart) <= day(aEnd);
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "1 Jan 2027", for the messages built here. */
function plainDate(iso: string): string {
  const [y, m, d] = day(iso).split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

// ─── Effective-dated versions ──────────────────────────────────────────────

type Dated = { effective_date: string };

/** The version in effect on a date: the latest that started by then, else the earliest. */
export function versionOn<T extends Dated>(versions: T[], date: string): T | null {
  const sorted = [...versions].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  let found: T | null = sorted[0] ?? null;
  for (const v of sorted) if (day(v.effective_date) <= day(date)) found = v;
  return found;
}

export type VersionStatus = "active" | "inactive" | "future";

export type VersionRow<T> = { version: T; start: string; end: string | null; status: VersionStatus };

/** Each version with the dates it covers: future (not started), active (covers today) or inactive (ended). */
export function policyHistory<T extends Dated>(versions: T[], today: string): VersionRow<T>[] {
  const sorted = [...versions].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  return sorted.map((version, i) => {
    const start = day(version.effective_date);
    const next = sorted[i + 1];
    const end = next ? fromUTC(toUTC(next.effective_date) - 86400000) : null;
    const status: VersionStatus = start > day(today) ? "future" : end !== null && end < day(today) ? "inactive" : "active";
    return { version, start, end, status };
  });
}

/** A policy as a whole: switched off, not yet in effect, or in use. */
export function policyStatus(policy: { active: boolean; first_effective_date: string }, today: string): VersionStatus {
  if (!policy.active) return "inactive";
  return day(policy.first_effective_date) > day(today) ? "future" : "active";
}

export const VERSION_STATUS_LABEL: Record<VersionStatus, string> = { active: "Active", inactive: "Inactive", future: "Future" };

/** A date plus whole months, clamped to the month's last day (31 Jan + 1 → 28 Feb). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = day(iso).split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.getUTCFullYear()}-${pad(first.getUTCMonth() + 1)}-${pad(Math.min(d, last))}`;
}

/**
 * The first date a crew can take this policy: join date plus the minimum
 * service. Null when there is no wait (or no join date to count from).
 */
export function eligibleFrom(policy: Pick<PolicyRules, "min_service_months">, crew: Pick<CrewFacts, "join_date">): string | null {
  if (!policy.min_service_months || !crew.join_date) return null;
  return addMonths(crew.join_date, policy.min_service_months);
}

/** Why this crew can't take this policy on a date, or null when they can. */
export function eligibilityError(policy: PolicyRules, crew: CrewFacts, onDate: string): string | null {
  if (!policyApplies(policy, crew)) return `${policy.name} is not assigned to this crew`;
  const from = eligibleFrom(policy, crew);
  if (from && day(onDate) < from) {
    return `${policy.name} is available after ${policy.min_service_months} months of service`;
  }
  return null;
}

/** A number of days as shown everywhere: 12, 0,5, 11,5. */
export function formatDays(n: number): string {
  return n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

/** "1 day" / "0,5 days" / "12 days". */
export const dayCount = (n: number) => `${formatDays(n)} ${n === 1 ? "day" : "days"}`;

/** "12 days a year" / "Up to 3 days per request" / "No limit". */
export function allowanceLabel(policy: Pick<PolicyRules, "allowance_type" | "days" | "max_days_per_request">): string {
  if (policy.allowance_type === "yearly") return `${dayCount(policy.days ?? 0)} a year`;
  if (policy.max_days_per_request) return `Up to ${dayCount(policy.max_days_per_request)} per request`;
  return "No limit";
}

/**
 * Days a yearly policy gives a crew for one calendar year, before any carry
 * over. Nothing in a year the crew never becomes eligible in. With proration,
 * the first year gives only the months left from the month they start to
 * count (the end of the waiting period, else the join date), rounded up.
 */
export function entitlementFor(policy: PolicyRules, crew: CrewFacts, year: number): number {
  if (policy.allowance_type !== "yearly") return 0;
  if (!policyApplies(policy, crew)) return 0;
  const full = Number(policy.days) || 0;
  const start = eligibleFrom(policy, crew) ?? (crew.join_date ? day(crew.join_date) : null);
  if (!start) return full;
  const startYear = Number(start.slice(0, 4));
  if (startYear > year) return 0;
  if (startYear < year || !policy.prorate_first_year) return full;
  const monthsLeft = 13 - Number(start.slice(5, 7));
  return Math.ceil((full * monthsLeft) / 12);
}

/** The last date carried days can be used in `year`; null when they don't lapse. */
export function carryOverExpiry(policy: Pick<PolicyRules, "carry_over_expiry_months">, year: number): string | null {
  const m = policy.carry_over_expiry_months;
  if (!m || m >= 12) return null;
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${year}-${pad(m)}-${pad(last)}`;
}

export type Balance = {
  /** Days given for the year; null when the policy has no balance. */
  entitled: number | null;
  /** Days brought in from last year that still count (lapsed ones left out). */
  carried: number;
  /** Net of the year's manual adjustments. */
  adjusted: number;
  used: number;
  pending: number;
  /** Entitled plus carried, minus used and pending; null when there is no balance. */
  remaining: number | null;
};

/**
 * One crew's balance on one policy for a calendar year. A request belongs to
 * the year it starts in. `requests` must be that crew's requests on that
 * policy. `asOf` decides whether carried days have lapsed yet: today for a
 * balance on screen, the leave's start date when checking a request.
 *
 * Carry over looks one year back only: what was left of last year's own
 * allowance, capped by the policy.
 */
export function balanceFor(
  policy: PolicyRules,
  crew: CrewFacts,
  requests: RequestFacts[],
  year: number,
  asOf: string,
  /** That crew's manual adjustments on that policy. */
  adjustments: AdjustmentFacts[] = [],
): Balance {
  const inYear = (r: RequestFacts, y: number) => Number(day(r.start_date).slice(0, 4)) === y;
  let used = 0;
  let pending = 0;
  for (const r of requests) {
    if (!inYear(r, year)) continue;
    if (r.status === "approved") used += Number(r.days) || 0;
    else if (r.status === "pending") pending += Number(r.days) || 0;
  }
  if (policy.allowance_type !== "yearly") return { entitled: null, carried: 0, adjusted: 0, used, pending, remaining: null };

  const entitled = entitlementFor(policy, crew, year);
  const carried = carriedIn(policy, crew, requests, year, adjustments) - carryOverLapsed(policy, crew, requests, year, asOf, adjustments);
  const adjusted = adjustedIn(adjustments, year);
  return { entitled, carried, adjusted, used, pending, remaining: entitled + carried + adjusted - used - pending };
}

const startsIn = (r: RequestFacts, year: number) => Number(day(r.start_date).slice(0, 4)) === year;
const sumDays = (rows: RequestFacts[]) => rows.reduce((sum, r) => sum + (Number(r.days) || 0), 0);

/** Net of the manual adjustments dated in `year`. */
function adjustedIn(adjustments: AdjustmentFacts[], year: number): number {
  return adjustments
    .filter((a) => Number(day(a.adjustment_date).slice(0, 4)) === year)
    .reduce((sum, a) => sum + (Number(a.days) || 0), 0);
}

/** Days brought into `year` from the year before: what was left of that year's own allowance and adjustments, up to the cap. */
function carriedIn(policy: PolicyRules, crew: CrewFacts, requests: RequestFacts[], year: number, adjustments: AdjustmentFacts[] = []): number {
  if (policy.allowance_type !== "yearly" || policy.carry_over_days <= 0) return 0;
  const lastUsed = sumDays(requests.filter((r) => startsIn(r, year - 1) && r.status === "approved"));
  const lastLeft = entitlementFor(policy, crew, year - 1) + adjustedIn(adjustments, year - 1) - lastUsed;
  return Math.min(policy.carry_over_days, Math.max(0, lastLeft));
}

/** Carried days lost at the expiry: the ones not taken by then. Nothing before the expiry has passed. */
function carryOverLapsed(
  policy: PolicyRules,
  crew: CrewFacts,
  requests: RequestFacts[],
  year: number,
  asOf: string,
  adjustments: AdjustmentFacts[] = [],
): number {
  const expiry = carryOverExpiry(policy, year);
  if (!expiry || day(asOf) <= expiry) return 0;
  const takenInTime = sumDays(
    requests.filter((r) => startsIn(r, year) && (r.status === "approved" || r.status === "pending") && day(r.start_date) <= expiry),
  );
  return Math.max(0, carriedIn(policy, crew, requests, year, adjustments) - takenInTime);
}

export type BalanceMovement = {
  date: string;
  kind: "allowance" | "carry_over" | "adjustment" | "taken" | "pending" | "expired";
  /** What happened, in a few words. */
  label: string;
  /** Days added (+) or taken off (−). */
  change: number;
  /** The balance after this movement. */
  balance: number;
};

/**
 * How one crew's balance on a yearly policy moved through a calendar year,
 * oldest first: the allowance, days carried in, manual adjustments, each
 * request (approved or still pending) and carried days that lapsed. The last row's balance is the
 * remaining balance (balanceFor). Empty for a policy without a balance.
 */
export function balanceMovements(
  policy: PolicyRules,
  crew: CrewFacts,
  requests: RequestFacts[],
  year: number,
  asOf: string,
  adjustments: AdjustmentFacts[] = [],
): BalanceMovement[] {
  if (policy.allowance_type !== "yearly") return [];
  const rows: Omit<BalanceMovement, "balance">[] = [];
  const firstDay = `${year}-01-01`;

  const entitled = entitlementFor(policy, crew, year);
  if (entitled > 0) {
    // In the first year the allowance arrives when the crew starts to count.
    const start = eligibleFrom(policy, crew) ?? (crew.join_date ? day(crew.join_date) : null);
    const prorated = entitled !== (Number(policy.days) || 0);
    rows.push({
      date: start && start > firstDay ? start : firstDay,
      kind: "allowance",
      label: prorated ? `${year} allowance, prorated` : `${year} allowance`,
      change: entitled,
    });
  }

  const carried = carriedIn(policy, crew, requests, year, adjustments);
  if (carried > 0) rows.push({ date: firstDay, kind: "carry_over", label: `Carried over from ${year - 1}`, change: carried });

  for (const r of requests) {
    if (!startsIn(r, year)) continue;
    const days = Number(r.days) || 0;
    if (r.status === "approved") rows.push({ date: day(r.start_date), kind: "taken", label: "Time off taken", change: -days });
    else if (r.status === "pending") rows.push({ date: day(r.start_date), kind: "pending", label: "Time off requested, pending", change: -days });
  }

  for (const a of adjustments) {
    if (Number(day(a.adjustment_date).slice(0, 4)) !== year) continue;
    rows.push({
      date: day(a.adjustment_date),
      kind: "adjustment",
      label: a.note ? `Adjustment: ${a.note}` : "Adjustment",
      change: Number(a.days) || 0,
    });
  }

  const lapsed = carryOverLapsed(policy, crew, requests, year, asOf, adjustments);
  const expiry = carryOverExpiry(policy, year);
  if (lapsed > 0 && expiry) rows.push({ date: expiry, kind: "expired", label: "Carried over days expired", change: -lapsed });

  // By date; on the same date, what adds comes before what takes off.
  rows.sort((a, b) => a.date.localeCompare(b.date) || b.change - a.change);
  let balance = 0;
  return rows.map((r) => ({ ...r, balance: (balance += r.change) }));
}

/**
 * Checks a request against its policy. `others` are the crew's other requests
 * (all policies), without the one being edited. Returns the first problem, or
 * null when the request is fine.
 */
export function requestError(args: {
  policy: PolicyRules & { id: string };
  crew: CrewFacts;
  start: string;
  end: string;
  /** Days the request charges (chargedDays). */
  days: number;
  /** Half of one day. */
  halfDay?: boolean;
  others: (RequestFacts & { policy_id: string })[];
  /** The crew's manual adjustments on this policy. */
  adjustments?: AdjustmentFacts[];
  /** Notice only binds a crew asking for themselves; HR can record leave late. */
  enforceNotice: boolean;
  today: string;
}): string | null {
  const { policy, crew, start, end, days, others, enforceNotice, today } = args;
  if (day(end) < day(start)) return "End date can't be before start date";
  if (args.halfDay) {
    if (!policy.allow_half_day) return `${policy.name} can't be taken as a half day`;
    if (day(end) !== day(start)) return "A half day is one date";
  }

  if (policy.first_effective_date && day(start) < day(policy.first_effective_date)) {
    return `${policy.name} takes effect on ${plainDate(policy.first_effective_date)}`;
  }

  const notEligible = eligibilityError(policy, crew, start);
  if (notEligible) return notEligible;

  if (enforceNotice && policy.min_notice_days > 0 && daysBetween(today, start) < policy.min_notice_days) {
    return `${policy.name} must be requested at least ${policy.min_notice_days} days ahead`;
  }

  const live = others.filter((o) => o.status === "pending" || o.status === "approved");
  if (live.some((o) => rangesOverlap(start, end, o.start_date, o.end_date))) {
    return "There is already time off on these dates";
  }

  if (days <= 0) return "These dates are all rostered days off";

  if (policy.max_days_per_request && days > policy.max_days_per_request) {
    return `${policy.name} is up to ${dayCount(policy.max_days_per_request)} per request`;
  }

  if (policy.allowance_type === "yearly") {
    const year = Number(day(start).slice(0, 4));
    const { remaining } = balanceFor(policy, crew, live.filter((o) => o.policy_id === policy.id), year, start, args.adjustments);
    if (remaining !== null && days > remaining) {
      return `Not enough ${policy.name.toLowerCase()} balance: ${dayCount(Math.max(0, remaining))} left in ${year}`;
    }
  }
  return null;
}
