import type { OvertimeCompensationVersion } from "@/lib/supabase/types";

export type OvertimeHistoryRow = {
  version: OvertimeCompensationVersion;
  start: string;
  end: string | null;
  active: boolean;
};

function addDays(iso: string, days: number) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

/** History rows with effective ranges; active = today in [start, next-1]. */
export function overtimeHistory(versions: OvertimeCompensationVersion[], today: string): OvertimeHistoryRow[] {
  const sorted = [...versions].sort((a, b) => a.effective_date.localeCompare(b.effective_date));
  return sorted.map((version, i) => {
    const start = version.effective_date;
    const next = sorted[i + 1];
    const end = next ? addDays(next.effective_date, -1) : null;
    const active = today >= start && (end === null || today <= end);
    return { version, start, end, active };
  });
}

/** The version in effect today (latest effective ≤ today), or earliest if all future. */
export function activeOvertimeVersion(versions: OvertimeCompensationVersion[], today: string): OvertimeCompensationVersion | null {
  if (versions.length === 0) return null;
  const rows = overtimeHistory(versions, today);
  return rows.find((r) => r.active)?.version ?? rows[0].version;
}

/** "4.5 hours/day cap" style label, or "No cap". */
export function overtimeCapLabel(v: OvertimeCompensationVersion): string {
  return v.cap_hours ? `Max ${v.max_hours_per_day} hrs/day` : "No cap";
}

// ─── Who an overtime setting applies to ────────────────────────────────────

/** An overtime setting's criteria. Each is optional; empty = any crew. */
export type OvertimeCriteria = {
  department_id: string | null;
  job_position_id: string | null;
  job_level_id: string | null;
  employment_status_id: string | null;
};

/**
 * The criteria in tie-break order: when two matching settings have the same
 * number of criteria, the one set on the earlier criterion here wins.
 */
export const OVERTIME_CRITERIA = [
  { key: "job_position_id", label: "Job position" },
  { key: "job_level_id", label: "Job level" },
  { key: "department_id", label: "Department" },
  { key: "employment_status_id", label: "Employment type" },
] as const;

type CrewCriteria = { [K in keyof OvertimeCriteria]?: string | null };

/** Whether every criterion the setting has matches the crew. */
export function overtimeMatches(rule: OvertimeCriteria, crew: CrewCriteria): boolean {
  return OVERTIME_CRITERIA.every(({ key }) => !rule[key] || rule[key] === crew[key]);
}

/** How a setting ranks: more criteria first, then the tie-break order. */
function rank(rule: OvertimeCriteria): number[] {
  const set = OVERTIME_CRITERIA.map(({ key }) => (rule[key] ? 1 : 0));
  return [set.reduce((a: number, b) => a + b, 0), ...set];
}

/**
 * The overtime setting for a crew: of the settings that match, the most
 * specific one (most criteria; ties broken by OVERTIME_CRITERIA order).
 */
export function pickOvertimeRule<T extends OvertimeCriteria>(rules: T[], crew: CrewCriteria): T | null {
  let best: T | null = null;
  for (const r of rules) {
    if (overtimeMatches(r, crew) && (!best || outranks(rank(r), rank(best)))) best = r;
  }
  return best;
}

/** Lexicographic "a > b" over two ranks. */
function outranks(a: number[], b: number[]): boolean {
  const i = a.findIndex((v, j) => v !== b[j]);
  return i !== -1 && a[i] > b[i];
}

/** Whether two settings have exactly the same criteria. */
export function sameOvertimeCriteria(a: OvertimeCriteria, b: OvertimeCriteria): boolean {
  return OVERTIME_CRITERIA.every(({ key }) => (a[key] ?? null) === (b[key] ?? null));
}

/** The choices for each criterion (id + name), keyed like the criteria. */
export type OvertimeCriteriaOptions = Record<keyof OvertimeCriteria, { id: string; name: string }[]>;

/** The criteria in reading order, for forms and summaries. */
export const OVERTIME_CRITERIA_DISPLAY = [
  { key: "department_id", label: "Department", any: "All departments" },
  { key: "job_position_id", label: "Job position", any: "All job positions" },
  { key: "job_level_id", label: "Job level", any: "All job levels" },
  { key: "employment_status_id", label: "Employment type", any: "All employment types" },
] as const;

/** "Department: Marketing · Job level: Staff", or "All crew" when it has no criteria. */
export function overtimeAppliesTo(rule: OvertimeCriteria, options: OvertimeCriteriaOptions): string {
  const parts = OVERTIME_CRITERIA_DISPLAY.flatMap(({ key, label }) => {
    const id = rule[key];
    return id ? [`${label}: ${options[key].find((o) => o.id === id)?.name ?? "—"}`] : [];
  });
  return parts.length ? parts.join(" · ") : "All crew";
}

/** Each criterion's value for a details list: the name, or "All …" when unused. */
export function overtimeCriteriaRows(rule: OvertimeCriteria, options: OvertimeCriteriaOptions) {
  return OVERTIME_CRITERIA_DISPLAY.map(({ key, label, any }) => {
    const id = rule[key];
    return { label, value: id ? options[key].find((o) => o.id === id)?.name ?? "—" : any };
  });
}
