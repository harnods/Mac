"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";

type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

const locationSchema = z.object({ name: z.string().trim().min(1).max(80) });

export async function createLocation(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.LOCATIONS_CREATE)) return { ok: false, error: "No permission" };

  const parsed = locationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stations")
    .insert({ name: parsed.data.name, updated_by: profile.id })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.code === "23505" ? "Station already exists" : error.message };

  revalidatePath("/settings/stations");
  revalidatePath("/inventory", "layout");
  return { ok: true, id: data.id };
}

export async function updateLocation(id: string, raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.LOCATIONS_EDIT)) return { ok: false, error: "No permission" };

  const parsed = locationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("stations")
    .update({ name: parsed.data.name, updated_by: profile.id })
    .eq("id", id);
  if (error) return { ok: false, error: error.code === "23505" ? "Station already exists" : error.message };

  revalidatePath("/settings/stations");
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

export async function deleteLocation(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.LOCATIONS_DELETE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  const { data: st } = await supabase.from("stations").select("code").eq("id", id).maybeSingle();
  const code = (st as { code: string } | null)?.code ?? "";
  // In use as an asset's place, or as a product's / recipe's station.
  const [{ count: placed }, { count: made }, { count: recipes }] = await Promise.all([
    supabase.from("items").select("id", { count: "exact", head: true }).eq("location_id", id).is("deleted_at", null),
    supabase.from("items").select("id", { count: "exact", head: true }).eq("station", code).is("deleted_at", null),
    supabase.from("recipes").select("id", { count: "exact", head: true }).eq("station", code),
  ]);
  const used = (placed ?? 0) + (made ?? 0);
  if (used > 0 || (recipes ?? 0) > 0) {
    const parts = [used > 0 ? `${used} item(s)` : null, (recipes ?? 0) > 0 ? `${recipes} recipe(s)` : null].filter(Boolean);
    return { ok: false, error: `Cannot delete: this station is used by ${parts.join(" and ")}` };
  }

  const { error } = await supabase.from("stations").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/stations");
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

/**
 * Add a station from a picker (product, recipe, prep item, asset): anyone who
 * can add or edit those may create one on the fly, not only Settings admins.
 * Returns the station's id and its code (what products/recipes store).
 */
export async function createStationQuick(raw: unknown): Promise<{ ok: true; id: string; code: string } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  const allowed = [
    P.LOCATIONS_CREATE, P.PRODUCTS_CREATE, P.PRODUCTS_EDIT, P.RECIPES_CREATE, P.RECIPES_EDIT,
    P.ASSETS_CREATE, P.ASSETS_EDIT, P.PREP_ITEMS_CREATE, P.PREP_ITEMS_EDIT,
  ].some((k) => can(profile, k));
  if (!allowed) return { ok: false, error: "No permission" };

  const parsed = locationSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  // The permission is checked above; the insert itself bypasses the
  // Settings-only RLS policy.
  const admin = createServiceClient();
  const { data, error } = await admin
    .from("stations")
    .insert({ name: parsed.data.name, updated_by: profile.id })
    .select("id, code")
    .single();
  if (error) return { ok: false, error: error.code === "23505" ? "Station already exists" : error.message };

  revalidatePath("/settings/stations");
  revalidatePath("/inventory", "layout");
  revalidatePath("/recipes", "layout");
  return { ok: true, id: data.id as string, code: data.code as string };
}
