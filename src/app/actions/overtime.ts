"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import type { OvertimeCompensation, OvertimeCompensationVersion } from "@/lib/supabase/types";
import { pickOvertimeRule, type OvertimeCriteria, type OvertimeCriteriaOptions } from "@/lib/overtime";
import { crewHasLeft, type CrewTenure } from "@/lib/crew-access";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

const COMP_COLUMNS = "id,name,department_id,job_position_id,job_level_id,employment_status_id,updated_by,updated_at,created_at";
const VERSION_COLUMNS =
  "id,compensation_id,effective_date,amount_per_hour,cap_hours,max_hours_per_day,created_by,created_at";

const overtimeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  // Who it applies to; empty = any.
  department_id: z.string().uuid().nullable().optional(),
  job_position_id: z.string().uuid().nullable().optional(),
  job_level_id: z.string().uuid().nullable().optional(),
  employment_status_id: z.string().uuid().nullable().optional(),
  amount_per_hour: z.coerce.number().min(0),
  cap_hours: z.coerce.boolean(),
  max_hours_per_day: z.coerce.number().min(0).max(24),
  effective_date: z.string().trim().min(1, "Effective date is required"),
});

export async function getOvertimeCompensations(): Promise<{
  compensations: OvertimeCompensation[];
  versions: OvertimeCompensationVersion[];
}> {
  const supabase = await createClient();
  const [{ data: comps }, { data: vers }] = await Promise.all([
    supabase.from("overtime_compensations").select(COMP_COLUMNS).order("name"),
    supabase.from("overtime_compensation_versions").select(VERSION_COLUMNS).order("effective_date", { ascending: true }),
  ]);
  return {
    compensations: (comps ?? []) as OvertimeCompensation[],
    versions: (vers ?? []) as OvertimeCompensationVersion[],
  };
}

export async function getOvertimeCompensation(id: string) {
  const supabase = await createClient();
  const [{ data: compensation }, { data: versions }] = await Promise.all([
    supabase.from("overtime_compensations").select(COMP_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("overtime_compensation_versions").select(VERSION_COLUMNS).eq("compensation_id", id).order("effective_date", { ascending: true }),
  ]);
  return {
    compensation: compensation as OvertimeCompensation | null,
    versions: (versions ?? []) as OvertimeCompensationVersion[],
  };
}

export async function createOvertimeCompensation(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.EMPLOYEES_CREATE)) return { ok: false, error: "No permission" };

  const parsed = overtimeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("overtime_compensations")
    .insert({ name: d.name, ...criteriaOf(d), updated_by: profile.id })
    .select("id")
    .single();
  if (error) return { ok: false, error: criteriaError(error) };

  const { error: verr } = await supabase.from("overtime_compensation_versions").insert({
    compensation_id: data.id,
    effective_date: d.effective_date,
    amount_per_hour: d.amount_per_hour,
    cap_hours: d.cap_hours,
    max_hours_per_day: d.max_hours_per_day,
    created_by: profile.id,
  });
  if (verr) return { ok: false, error: verr.message };

  revalidatePath("/hr", "layout");
  return { ok: true, id: data.id };
}

/**
 * Update the master (name, job level) and upsert the version for the effective
 * date — same date updates in place, a new date forks a new history entry.
 */
export async function updateOvertimeCompensation(id: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.EMPLOYEES_EDIT)) return { ok: false, error: "No permission" };

  const parsed = overtimeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("overtime_compensations")
    .update({ name: d.name, ...criteriaOf(d), updated_by: profile.id, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: criteriaError(error) };

  const { error: verr } = await supabase.from("overtime_compensation_versions").upsert(
    {
      compensation_id: id,
      effective_date: d.effective_date,
      amount_per_hour: d.amount_per_hour,
      cap_hours: d.cap_hours,
      max_hours_per_day: d.max_hours_per_day,
      created_by: profile.id,
    },
    { onConflict: "compensation_id,effective_date" },
  );
  if (verr) return { ok: false, error: verr.message };

  revalidatePath("/hr", "layout");
  return { ok: true };
}

export async function deleteOvertimeCompensation(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.EMPLOYEES_DELETE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  if (await isOvertimeCompensationUsed(supabase, id))
    return { ok: false, error: "This overtime setting has been used in a payroll run and can't be deleted." };
  const { error } = await supabase.from("overtime_compensations").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

/** Whether a payroll run has paid overtime from this setting. */
async function isOvertimeCompensationUsed(supabase: Awaited<ReturnType<typeof createClient>>, id: string): Promise<boolean> {
  const { count } = await supabase
    .from("payslips")
    .select("id", { count: "exact", head: true })
    .eq("overtime_compensation_id", id);
  return (count ?? 0) > 0;
}

/** Ids of the overtime settings a payroll run has used (they can't be deleted). */
export async function getUsedOvertimeCompensationIds(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("payslips").select("overtime_compensation_id").not("overtime_compensation_id", "is", null);
  return [...new Set((data ?? []).map((r: { overtime_compensation_id: string }) => r.overtime_compensation_id))];
}

/** The criteria columns from a parsed form (empty → null = any). */
function criteriaOf(d: z.infer<typeof overtimeSchema>) {
  return {
    department_id: d.department_id || null,
    job_position_id: d.job_position_id || null,
    job_level_id: d.job_level_id || null,
    employment_status_id: d.employment_status_id || null,
  };
}

function criteriaError(error: { code?: string; message: string }): string {
  return error.code === "23505"
    ? "Another overtime setting already has exactly these criteria. Change the criteria or edit that setting."
    : error.message;
}

/** The departments, job positions, job levels and employment types to pick from. */
export async function getOvertimeCriteriaOptions(): Promise<OvertimeCriteriaOptions> {
  const supabase = await createClient();
  const list = (table: string) => supabase.from(table).select("id,name").order("name");
  const [d, p, l, e] = await Promise.all([list("departments"), list("job_positions"), list("job_levels"), list("employment_statuses")]);
  return {
    department_id: d.data ?? [],
    job_position_id: p.data ?? [],
    job_level_id: l.data ?? [],
    employment_status_id: e.data ?? [],
  };
}

/**
 * Who gets which overtime setting today: per setting, the current crew it
 * applies to (after the most-specific-wins rule), and the crew no setting
 * covers (they get no overtime pay).
 */
export async function getOvertimeCoverage(rules: OvertimeCompensation[]): Promise<{
  bySetting: Record<string, { id: string; name: string }[]>;
  uncovered: { id: string; name: string }[];
}> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select("id,name,department_id,job_position_id,job_level_id,employment_status_id,active,inactive_date,termination_date,last_day")
    .is("deleted_at", null)
    .order("name");
  type Crew = CrewTenure & { id: string; name: string } & Record<keyof OvertimeCriteria, string | null>;
  const bySetting: Record<string, { id: string; name: string }[]> = {};
  const uncovered: { id: string; name: string }[] = [];
  for (const c of (data ?? []) as Crew[]) {
    if (crewHasLeft(c)) continue;
    const rule = pickOvertimeRule(rules, c);
    if (rule) (bySetting[rule.id] ??= []).push({ id: c.id, name: c.name });
    else uncovered.push({ id: c.id, name: c.name });
  }
  return { bySetting, uncovered };
}
