"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { completePrepOrderCore, createPrepOrderCore } from "@/lib/ops/prep-orders";

type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

export async function createPrepOrder(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PREP_ORDERS_CREATE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const res = await createPrepOrderCore(supabase, profile, raw);
  if (!res.ok) return res;

  revalidatePath("/prep-orders");
  return res;
}

export async function completePrepOrder(id: string, actualQty: number, varianceReason?: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PREP_ORDERS_COMPLETE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const res = await completePrepOrderCore(supabase, profile.id, id, actualQty, varianceReason);
  if (!res.ok) return res;

  revalidatePath("/prep-orders");
  revalidatePath(`/prep-orders/${id}`);
  revalidatePath("/inventory", "layout");
  return { ok: true };
}

export async function cancelPrepOrder(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PREP_ORDERS_CANCEL)) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  const { data: order } = await supabase
    .from("prep_orders")
    .select("status")
    .eq("id", id)
    .maybeSingle();

  if (!order) return { ok: false, error: "Prep order not found" };
  if (order.status !== "pending") return { ok: false, error: "Only pending orders can be cancelled" };

  const { error } = await supabase
    .from("prep_orders")
    .update({ status: "cancelled", updated_by: profile.id })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/prep-orders");
  revalidatePath(`/prep-orders/${id}`);
  return { ok: true };
}
