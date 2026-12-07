import "server-only";

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OpsResult } from "./stock-adjustment";

/*
 * Per-item purchase request review (qty / supplier / approve / reject) and the
 * request-level status roll-up. Shared by the web server action and the
 * Telegram bot. Callers do auth/permission checks and cache revalidation.
 */

export const updateItemSchema = z.object({
  qty: z.coerce.number().positive().nullable().optional(),
  /** The qty the approver approves; may differ from the requested qty. */
  approved_qty: z.coerce.number().positive().nullable().optional(),
  supplier_id: z.string().uuid().nullable().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

/**
 * Approver reviews a single requested item: approve it (with the qty they
 * approve, which can differ from the requested qty), reject it, or assign a
 * supplier. Approval is per item, not per whole request; the
 * request-level status is recomputed as an aggregate afterwards.
 */
export async function updatePurchaseRequestItemCore(
  supabase: SupabaseClient,
  profileId: string,
  itemId: string,
  raw: unknown,
): Promise<OpsResult> {

  const parsed = updateItemSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const { data: row } = await supabase
    .from("purchase_request_items")
    .select("request_id, qty, approved_qty")
    .eq("id", itemId)
    .maybeSingle();
  if (!row) return { ok: false, error: "Item not found" };

  const patch: Record<string, unknown> = {};
  if (parsed.data.qty !== undefined) patch.qty = parsed.data.qty;
  if (parsed.data.supplier_id !== undefined) patch.supplier_id = parsed.data.supplier_id;
  if (parsed.data.approved_qty !== undefined) patch.approved_qty = parsed.data.approved_qty;
  if (parsed.data.status !== undefined) {
    patch.status = parsed.data.status;
    // Approving without a qty (the bot, a quick approve) approves what was requested;
    // a rejected or reopened item has no approved qty.
    if (parsed.data.status === "approved" && patch.approved_qty == null) patch.approved_qty = row.approved_qty ?? row.qty;
    if (parsed.data.status !== "approved") patch.approved_qty = null;
  }
  if (Object.keys(patch).length === 0) return { ok: true, id: itemId };

  const { data: updated, error } = await supabase.from("purchase_request_items").update(patch).eq("id", itemId).select("id");
  if (error) return { ok: false, error: error.message };
  // Row security drops an update it doesn't allow without an error: say so instead of a false success.
  if (!updated?.length) return { ok: false, error: "You can't review this item" };

  await recomputeRequestStatus(supabase, row.request_id as string, profileId);

  return { ok: true, id: itemId };
}

/** Roll the per-item statuses up to the request: pending if any item is still
 *  pending, else approved if any approved, else rejected. */
export async function recomputeRequestStatus(
  supabase: SupabaseClient,
  requestId: string,
  profileId: string,
) {
  const { data: items } = await supabase
    .from("purchase_request_items")
    .select("status")
    .eq("request_id", requestId);
  const statuses = ((items ?? []) as { status: string }[]).map((i) => i.status);
  if (statuses.length === 0) return;

  // Don't override a still-editable draft.
  const { data: reqRow } = await supabase
    .from("purchase_requests")
    .select("status")
    .eq("id", requestId)
    .maybeSingle();
  if (!reqRow || reqRow.status === "draft") return;

  const next = statuses.some((s) => s === "pending")
    ? "pending"
    : statuses.some((s) => s === "approved")
      ? "approved"
      : "rejected";

  const reviewed = next !== "pending";
  await supabase
    .from("purchase_requests")
    .update({
      status: next,
      reviewed_by: reviewed ? profileId : null,
      reviewed_at: reviewed ? new Date().toISOString() : null,
      updated_by: profileId,
    })
    .eq("id", requestId);
}

