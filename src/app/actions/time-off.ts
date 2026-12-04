"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { crewHasLeft, type CrewTenure } from "@/lib/crew-access";
import { hasModule } from "@/lib/modules";
import { can, P } from "@/lib/permissions";
import {
  POLICY_COLUMNS,
  checkTimeOffRequest,
  toPolicy,
} from "@/lib/time-off-server";
import type {
  TimeOffAdjustment,
  TimeOffPolicy,
  TimeOffRequestWithRelations,
} from "@/lib/supabase/types";

export type ActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

/** The tenant has the Time off module switched off (platform console). */
const OFF: ActionResult = {
  ok: false,
  error: "Time off is not switched on for this business",
};

// ── Policies ─────────────────────────────────────────────────────────────────

const whole = (label: string, max: number) =>
  z.coerce.number().int(`${label} must be a whole number`).min(0).max(max);

const policySchema = z
  .object({
    name: z.string().trim().min(1, "Policy name is required").max(60),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,5}$/, "Policy code is 2 to 5 letters or numbers"),
    effective_date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Effective date is required"),
    is_paid: z.boolean(),
    allowance_type: z.enum(["yearly", "unlimited"]),
    days: z.coerce
      .number()
      .int("Days must be a whole number")
      .min(1, "Days must be at least 1")
      .max(366)
      .nullable()
      .optional(),
    min_service_months: whole("Waiting period", 240).default(0),
    prorate_first_year: z.boolean().default(false),
    carry_over_days: whole("Carry over", 366).default(0),
    carry_over_expiry_months: z.coerce
      .number()
      .int()
      .min(1)
      .max(12)
      .nullable()
      .optional(),
    show_in_crew_app: z.boolean().default(true),
    max_days_per_request: z.coerce
      .number()
      .int()
      .min(1, "Maximum days per request must be at least 1")
      .max(366)
      .nullable()
      .optional(),
    min_notice_days: whole("Notice", 365).default(0),
    count_days_off: z.boolean().default(false),
    allow_half_day: z.boolean().default(false),
    default_for_new_crew: z.boolean().default(false),
    employee_ids: z.array(z.string().uuid()).max(5000).default([]),
  })
  .refine((d) => d.allowance_type === "unlimited" || !!d.days, {
    message: "Days is required",
    path: ["days"],
  });

/** The policy's own columns: its name, code and who gets it by default. */
function policyRow(d: z.infer<typeof policySchema>) {
  return {
    name: d.name,
    code: d.code,
    default_for_new_crew: d.default_for_new_crew,
  };
}

/** The rules of the version that starts on the form's effective date. Balance settings only apply to a yearly policy. */
function versionRow(
  policyId: string,
  d: z.infer<typeof policySchema>,
  userId: string,
) {
  const yearly = d.allowance_type === "yearly";
  return {
    policy_id: policyId,
    effective_date: d.effective_date,
    is_paid: d.is_paid,
    allowance_type: d.allowance_type,
    days: yearly ? d.days : null,
    min_service_months: d.min_service_months,
    prorate_first_year: yearly && d.prorate_first_year,
    carry_over_days: yearly ? d.carry_over_days : 0,
    carry_over_expiry_months:
      yearly && d.carry_over_days > 0
        ? d.carry_over_expiry_months ?? null
        : null,
    show_in_crew_app: d.show_in_crew_app,
    max_days_per_request: d.max_days_per_request ?? null,
    min_notice_days: d.min_notice_days,
    count_days_off: d.count_days_off,
    allow_half_day: d.allow_half_day,
    created_by: userId,
  };
}

/** Replaces the crew assigned to a policy. */
async function saveAssignments(
  supabase: Awaited<ReturnType<typeof createClient>>,
  policyId: string,
  d: z.infer<typeof policySchema>,
): Promise<string | null> {
  const { error: delError } = await supabase
    .from("time_off_policy_assignments")
    .delete()
    .eq("policy_id", policyId);
  if (delError) return delError.message;
  if (d.employee_ids.length === 0) return null;
  const rows = [...new Set(d.employee_ids)].map((employee_id) => ({
    policy_id: policyId,
    employee_id,
  }));
  const { error } = await supabase
    .from("time_off_policy_assignments")
    .insert(rows);
  return error?.message ?? null;
}

/** Unique (tenant, name) and (tenant, code): say so in plain words. */
const policyError = (message: string) =>
  message.includes("time_off_policies_name_key")
    ? "A policy with this name already exists"
    : message.includes("time_off_policies_code_key")
      ? "A policy with this code already exists"
      : message;

export async function getTimeOffPolicies(): Promise<TimeOffPolicy[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("time_off_policies")
    .select(POLICY_COLUMNS)
    .order("name");
  return ((data ?? []) as Record<string, unknown>[]).map((row) =>
    toPolicy(row),
  );
}

export async function getTimeOffPolicy(
  id: string,
): Promise<TimeOffPolicy | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("time_off_policies")
    .select(POLICY_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  return data ? toPolicy(data as Record<string, unknown>) : null;
}

/** The crew a policy can be assigned to: everyone still working (not resigned or inactive), by name. */
export async function getPolicyCrew(): Promise<
  {
    id: string;
    name: string;
    jobPosition: string | null;
    jobLevel: string | null;
    department: string | null;
    photoUrl: string | null;
  }[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select(
      "id,name,photo_url,active,inactive_date,termination_date,last_day, job_positions(name), job_levels(name), departments(name)",
    )
    .is("deleted_at", null)
    .order("name");
  type Row = CrewTenure & {
    id: string;
    name: string;
    photo_url: string | null;
    job_positions: { name: string } | null;
    job_levels: { name: string } | null;
    departments: { name: string } | null;
  };
  return ((data ?? []) as unknown as Row[])
    .filter((c) => !crewHasLeft(c))
    .map((c) => ({
      id: c.id,
      name: c.name,
      jobPosition: c.job_positions?.name ?? null,
      jobLevel: c.job_levels?.name ?? null,
      department: c.departments?.name ?? null,
      photoUrl: c.photo_url,
    }));
}

export async function createTimeOffPolicy(
  input: unknown,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_CREATE))
    return { ok: false, error: "No permission" };

  const parsed = policySchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("time_off_policies")
    .insert({
      ...policyRow(d),
      updated_by: profile.id,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: policyError(error.message) };
  const { error: versionError } = await supabase
    .from("time_off_policy_versions")
    .insert(versionRow(data.id, d, profile.id));
  if (versionError) {
    // A policy without rules can't be read: take it back.
    await supabase.from("time_off_policies").delete().eq("id", data.id);
    return { ok: false, error: versionError.message };
  }
  const assignError = await saveAssignments(supabase, data.id, d);
  if (assignError) return { ok: false, error: assignError };
  revalidatePath("/hr", "layout");
  return { ok: true, id: data.id };
}

export async function updateTimeOffPolicy(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_EDIT))
    return { ok: false, error: "No permission" };

  const parsed = policySchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("time_off_policies")
    .select("name,is_default")
    .eq("id", id)
    .maybeSingle();
  if (!target) return { ok: false, error: "Time off policy not found" };
  // A default policy keeps its name; its rules can change.
  if (target.is_default && d.name !== target.name) {
    return {
      ok: false,
      error: `“${target.name}” is a default policy and can't be renamed.`,
    };
  }

  const { error } = await supabase
    .from("time_off_policies")
    .update({
      ...policyRow(d),
      updated_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { ok: false, error: policyError(error.message) };
  // Same effective date: that version is corrected. A new date: a new version
  // starts there and the earlier rules stay in the changelog.
  const { error: versionError } = await supabase
    .from("time_off_policy_versions")
    .upsert(versionRow(id, d, profile.id), {
      onConflict: "policy_id,effective_date",
    });
  if (versionError) return { ok: false, error: versionError.message };
  const assignError = await saveAssignments(supabase, id, d);
  if (assignError) return { ok: false, error: assignError };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

/** An inactive policy stays on past requests but can't be picked for new ones. */
export async function setTimeOffPolicyActive(
  id: string,
  active: boolean,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_EDIT))
    return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("time_off_policies")
    .select("name,is_default")
    .eq("id", id)
    .maybeSingle();
  if (target?.is_default)
    return {
      ok: false,
      error: `“${target.name}” is a default policy and is always active.`,
    };

  const { error } = await supabase
    .from("time_off_policies")
    .update({
      active,
      updated_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

export async function deleteTimeOffPolicy(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_DELETE))
    return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("time_off_policies")
    .select("name,is_default")
    .eq("id", id)
    .maybeSingle();
  if (target?.is_default)
    return {
      ok: false,
      error: `“${target.name}” is a default policy and can't be deleted.`,
    };

  const { count } = await supabase
    .from("time_off_requests")
    .select("id", { count: "exact", head: true })
    .eq("policy_id", id);
  if (count) {
    return {
      ok: false,
      error:
        "This policy has time off requests, so it can't be deleted. Mark it as inactive instead.",
    };
  }

  const { error } = await supabase
    .from("time_off_policies")
    .delete()
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

// ── Requests ─────────────────────────────────────────────────────────────────

const date = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date");

const requestSchema = z.object({
  employee_id: z.string().uuid("Crew is required"),
  policy_id: z.string().uuid("Policy is required"),
  start_date: date,
  end_date: date,
  half_day: z.boolean().optional().default(false),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
  status: z
    .enum(["pending", "approved", "rejected"])
    .optional()
    .default("pending"),
});

/**
 * A request is decided once (owner, 2026-12-04): pending can be approved or
 * rejected, an approved one can only be cancelled (its balance comes back),
 * and rejected or cancelled is final. Only a pending request can be edited
 * or deleted.
 */
const NEXT_STATUS: Record<string, ("approved" | "rejected" | "cancelled")[]> = {
  pending: ["approved", "rejected"],
  approved: ["cancelled"],
  rejected: [],
  cancelled: [],
};
const DECIDED = "This request has already been decided, so it can't be changed.";

async function requestStatus(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
): Promise<string | null> {
  const { data } = await supabase.from("time_off_requests").select("status").eq("id", id).maybeSingle();
  return data?.status ?? null;
}

const REQUEST_COLUMNS =
  "id,employee_id,policy_id,start_date,end_date,days,half_day,reason,status,review_note,requested_by,reviewed_by,reviewed_at,created_at,updated_at, employees(id,name,photo_url), policy:time_off_policies(id,name,code)";

/** Every request, newest first; or only one policy's. */
export async function getTimeOffRequests(
  policyId?: string,
): Promise<TimeOffRequestWithRelations[]> {
  const supabase = await createClient();
  let query = supabase.from("time_off_requests").select(REQUEST_COLUMNS);
  if (policyId) query = query.eq("policy_id", policyId);
  const { data } = await query
    .order("start_date", { ascending: false })
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as TimeOffRequestWithRelations[]).map(
    (r) => ({ ...r, days: Number(r.days) || 0 }),
  );
}

export async function createTimeOffRequest(
  input: unknown,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_CREATE))
    return { ok: false, error: "No permission" };

  const parsed = requestSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const check = await checkTimeOffRequest(supabase, {
    employeeId: d.employee_id,
    policyId: d.policy_id,
    start: d.start_date,
    end: d.end_date,
    halfDay: d.half_day,
    selfService: false,
  });
  if (!check.ok) return check;

  const reviewed = d.status !== "pending";
  const { data, error } = await supabase
    .from("time_off_requests")
    .insert({
      employee_id: d.employee_id,
      policy_id: d.policy_id,
      start_date: d.start_date,
      end_date: d.end_date,
      half_day: d.half_day,
      days: check.days,
      reason: d.reason || null,
      status: d.status,
      requested_by: profile.id,
      reviewed_by: reviewed ? profile.id : null,
      reviewed_at: reviewed ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true, id: data.id };
}

export async function updateTimeOffRequest(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_EDIT))
    return { ok: false, error: "No permission" };

  const parsed = requestSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const current = await requestStatus(supabase, id);
  if (!current) return { ok: false, error: "Time off request not found" };
  if (current !== "pending") return { ok: false, error: DECIDED };
  const check = await checkTimeOffRequest(supabase, {
    employeeId: d.employee_id,
    policyId: d.policy_id,
    start: d.start_date,
    end: d.end_date,
    halfDay: d.half_day,
    excludeId: id,
    selfService: false,
  });
  // A rejected request holds no balance, so it only needs valid dates.
  if (!check.ok && d.status !== "rejected") return check;

  const reviewed = d.status !== "pending";
  const { error } = await supabase
    .from("time_off_requests")
    .update({
      employee_id: d.employee_id,
      policy_id: d.policy_id,
      start_date: d.start_date,
      end_date: d.end_date,
      half_day: d.half_day,
      ...(check.ok ? { days: check.days } : {}),
      reason: d.reason || null,
      status: d.status,
      reviewed_by: reviewed ? profile.id : null,
      reviewed_at: reviewed ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

export async function setTimeOffRequestStatus(
  id: string,
  status: "approved" | "rejected" | "cancelled",
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_EDIT))
    return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const current = await requestStatus(supabase, id);
  if (!current) return { ok: false, error: "Time off request not found" };
  if (!NEXT_STATUS[current]?.includes(status)) return { ok: false, error: DECIDED };

  // A pending request already holds its balance, so approving needs no new
  // check; rejecting or cancelling gives it back.
  const { error } = await supabase
    .from("time_off_requests")
    .update({
      status,
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", current);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

export async function deleteTimeOffRequest(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_DELETE))
    return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const current = await requestStatus(supabase, id);
  if (!current) return { ok: false, error: "Time off request not found" };
  if (current !== "pending") return { ok: false, error: DECIDED };
  const { error } = await supabase
    .from("time_off_requests")
    .delete()
    .eq("id", id)
    .eq("status", "pending");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

// ── Balance adjustments ──────────────────────────────────────────────────────

const ADJUSTMENT_COLUMNS = "id,employee_id,policy_id,adjustment_date,days,note,created_at";

/** Manual balance adjustments: all of them, or narrowed to a policy and/or a crew. */
export async function getTimeOffAdjustments(
  filter: { policyId?: string; employeeId?: string } = {},
): Promise<TimeOffAdjustment[]> {
  const supabase = await createClient();
  let query = supabase.from("time_off_adjustments").select(ADJUSTMENT_COLUMNS);
  if (filter.policyId) query = query.eq("policy_id", filter.policyId);
  if (filter.employeeId) query = query.eq("employee_id", filter.employeeId);
  const { data } = await query.order("adjustment_date", { ascending: true });
  return ((data ?? []) as TimeOffAdjustment[]).map((a) => ({ ...a, days: Number(a.days) || 0 }));
}

const adjustmentSchema = z.object({
  employee_id: z.string().uuid("Crew is required"),
  policy_id: z.string().uuid("Policy is required"),
  adjustment_date: date,
  // Half days allowed; the sign says add or take off.
  days: z.coerce
    .number()
    .refine((n) => n !== 0, "Days can't be zero")
    .refine((n) => Math.abs(n) <= 366 && Number.isInteger(n * 2), "Days must be a whole or half day"),
  note: z.string().trim().min(1, "Note is required").max(200),
});

/** Add days to, or take days off, one crew's balance on a policy with a balance. */
export async function createTimeOffAdjustment(input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!hasModule(profile.modules, "time_off")) return OFF;
  if (!can(profile, P.EMPLOYEES_EDIT)) return { ok: false, error: "No permission" };

  const parsed = adjustmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const policy = await getTimeOffPolicy(d.policy_id);
  if (!policy) return { ok: false, error: "Time off policy not found" };
  if (policy.allowance_type !== "yearly") return { ok: false, error: `${policy.name} has no balance to adjust` };
  if (!policy.employee_ids.includes(d.employee_id)) {
    return { ok: false, error: `${policy.name} is not assigned to this crew` };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("time_off_adjustments")
    .insert({
      employee_id: d.employee_id,
      policy_id: d.policy_id,
      adjustment_date: d.adjustment_date,
      days: d.days,
      note: d.note,
      created_by: profile.id,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true, id: data.id };
}
