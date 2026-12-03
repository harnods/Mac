"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import type { DailyCountFormula } from "@/lib/daily-count";

type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

/** Every formula version, newest effective date first. */
export async function getDailyCountFormulas(): Promise<(DailyCountFormula & { usedBy: number })[]> {
  const supabase = await createClient();
  const [{ data }, { data: counts }] = await Promise.all([
    supabase
      .from("daily_count_formulas")
      .select("id, effective_date, attributes, created_at, updated_at")
      .order("effective_date", { ascending: false }),
    supabase.from("daily_stock_counts").select("formula_id").not("formula_id", "is", null),
  ]);
  const used = new Map<string, number>();
  for (const c of (counts ?? []) as { formula_id: string }[]) used.set(c.formula_id, (used.get(c.formula_id) ?? 0) + 1);
  return ((data ?? []) as DailyCountFormula[]).map((f) => ({ ...f, usedBy: used.get(f.id) ?? 0 }));
}

const formulaSchema = z.object({
  effective_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "You must fill in effective date"),
  attributes: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(60),
        label: z.string().trim().min(1, "Every attribute needs a name").max(40),
        sign: z.enum(["add", "subtract"]),
      }),
    )
    .max(12, "Up to 12 attributes"),
});

/**
 * Save the formula. The same effective date updates that version in place; a
 * new date adds a version to the history (like payroll settings). A version a
 * daily count already uses can't change: set a new effective date instead.
 */
export async function saveDailyCountFormula(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.DAILY_STOCK_COUNTS_EDIT)) return { ok: false, error: "No permission" };

  const parsed = formulaSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { effective_date, attributes } = parsed.data;

  const keys = attributes.map((a) => a.key);
  if (new Set(keys).size !== keys.length) return { ok: false, error: "Attribute names must be different" };
  const labels = attributes.map((a) => a.label.toLowerCase());
  if (new Set(labels).size !== labels.length) return { ok: false, error: "Attribute names must be different" };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("daily_count_formulas")
    .select("id")
    .eq("effective_date", effective_date)
    .maybeSingle();

  if (existing) {
    const { count } = await supabase
      .from("daily_stock_counts")
      .select("id", { count: "exact", head: true })
      .eq("formula_id", existing.id);
    if ((count ?? 0) > 0) {
      return {
        ok: false,
        error: "Daily counts already use the formula from this date. Set a new effective date to change it.",
      };
    }
    const { error } = await supabase
      .from("daily_count_formulas")
      .update({ attributes, updated_by: profile.id, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("daily_count_formulas")
      .insert({ effective_date, attributes, created_by: profile.id, updated_by: profile.id });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/settings/daily-stock-count");
  return { ok: true };
}

/** Delete a version no daily count uses (the last one left stays). */
export async function deleteDailyCountFormula(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.DAILY_STOCK_COUNTS_EDIT)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const [{ count: used }, { count: total }] = await Promise.all([
    supabase.from("daily_stock_counts").select("id", { count: "exact", head: true }).eq("formula_id", id),
    supabase.from("daily_count_formulas").select("id", { count: "exact", head: true }),
  ]);
  if ((used ?? 0) > 0) return { ok: false, error: "Daily counts use this formula, so it can't be deleted" };
  if ((total ?? 0) <= 1) return { ok: false, error: "The only formula can't be deleted" };

  const { error } = await supabase.from("daily_count_formulas").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings/daily-stock-count");
  return { ok: true };
}
