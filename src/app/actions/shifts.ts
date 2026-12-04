"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { SHIFT_COLOR_VALUES } from "@/lib/shift-color";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

// Default shifts that can't be edited, deleted, or deactivated.
const LOCKED_SHIFTS = ["Day off", "Unpaid", "No schedule"];

const shiftSchema = z
  .object({
    name: z.string().trim().min(1, "Shift name is required").max(120),
    start_time: z.string().trim().min(1, "Start time is required"),
    end_time: z.string().trim().min(1, "End time is required"),
    break_minutes: z.coerce.number().int().min(0, "Break can't be negative").default(0),
    // Left out (the schedule builder's quick add): the database picks the least-used one.
    color: z.enum(SHIFT_COLOR_VALUES).optional(),
  })
  .refine((d) => d.start_time !== d.end_time, {
    message: "End time must differ from start time",
    path: ["end_time"],
  })
  .refine(
    (d) => {
      const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
      let length = toMin(d.end_time) - toMin(d.start_time);
      if (length < 0) length += 24 * 60; // overnight
      return Number.isNaN(length) || d.break_minutes < length;
    },
    { message: "Break must be shorter than the shift", path: ["break_minutes"] },
  );

export async function createShift(
  input: unknown,
  opts?: { revalidate?: boolean },
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.EMPLOYEES_CREATE)) return { ok: false, error: "No permission" };

  const parsed = shiftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shifts")
    .insert({
      name: parsed.data.name,
      start_time: parsed.data.start_time,
      end_time: parsed.data.end_time,
      break_minutes: parsed.data.break_minutes,
      ...(parsed.data.color ? { color: parsed.data.color } : {}),
      updated_by: profile.id,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  // Quick-add from the schedule builder skips revalidation so the in-progress
  // form isn't reset; it adds the shift to its pickers locally instead.
  if (opts?.revalidate !== false) revalidatePath("/hr", "layout");
  return { ok: true, id: data.id };
}

export async function updateShift(id: string, input: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.EMPLOYEES_EDIT)) return { ok: false, error: "No permission" };

  const parsed = shiftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();

  const { data: target } = await supabase.from("shifts").select("name").eq("id", id).maybeSingle();
  if (target && LOCKED_SHIFTS.includes(target.name)) {
    return { ok: false, error: `“${target.name}” is a default shift and can't be edited.` };
  }

  const { error } = await supabase
    .from("shifts")
    .update({
      name: parsed.data.name,
      start_time: parsed.data.start_time,
      end_time: parsed.data.end_time,
      break_minutes: parsed.data.break_minutes,
      ...(parsed.data.color ? { color: parsed.data.color } : {}),
      updated_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

/** Activate/deactivate a shift. Inactive shifts stay on historical attendance
 *  but are hidden from the crew clock-in picker. */
export async function setShiftActive(id: string, active: boolean): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.EMPLOYEES_EDIT)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data: target } = await supabase.from("shifts").select("name").eq("id", id).maybeSingle();
  if (target && LOCKED_SHIFTS.includes(target.name)) {
    return { ok: false, error: `“${target.name}” is a default shift and is always active.` };
  }

  const { error } = await supabase
    .from("shifts")
    .update({ active, updated_by: profile.id, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}

export async function deleteShift(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.EMPLOYEES_DELETE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  const { data: target } = await supabase.from("shifts").select("name").eq("id", id).maybeSingle();
  if (target && LOCKED_SHIFTS.includes(target.name)) {
    return { ok: false, error: `“${target.name}” is a default shift and can't be deleted.` };
  }

  const { error } = await supabase.from("shifts").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/hr", "layout");
  return { ok: true };
}
