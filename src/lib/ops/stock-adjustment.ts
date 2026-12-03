import "server-only";

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { convertToItemUnit } from "@/lib/units";

/*
 * Manual stock in/out (adjustment / waste). Shared by the web server action
 * (session client, RLS) and the Telegram bot (service client) so both write
 * the same stock_adjustments + items.on_hand + stock_ledger rows.
 * Callers do auth/permission checks and cache revalidation.
 */

export type OpsResult = { ok: true; id?: string } | { ok: false; error: string };

const adjustmentItemSchema = z.object({
  item_id: z.string().uuid(),
  qty: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().min(1, "Unit is required"),
});

export const createAdjustmentSchema = z.object({
  direction: z.enum(["in", "out"]),
  reason: z.string().min(1, "Reason is required").max(100),
  /** Free text next to the reason (who, which delivery, ...); kept apart from it. */
  note: z.string().max(300).optional(),
  adjustment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  items: z.array(adjustmentItemSchema).min(1, "Add at least one item"),
});

type CountConflictRow = { item_id: string; item: { name: string } | null };

function formatConflictNames(rows: CountConflictRow[]) {
  const names = [...new Set(rows.map((row) => row.item?.name).filter(Boolean))];
  if (names.length === 0) return "Selected items";
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
}

export async function applyStockAdjustment(
  supabase: SupabaseClient,
  profileId: string,
  raw: unknown,
): Promise<OpsResult> {
  const parsed = createAdjustmentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { direction, reason, note, adjustment_date, items } = parsed.data;
  const noteText = note?.trim() || null;
  // One adjustment = everything saved together: its rows share a batch id.
  const batchId = crypto.randomUUID();
  // Its short number (#10090), shared by all its rows.
  const { data: nextNumber, error: numberError } = await supabase.rpc("next_stock_adjustment_number");
  if (numberError || nextNumber == null) return { ok: false, error: numberError?.message ?? "Could not number the adjustment" };

  // Check for duplicate items
  const itemIds = items.map((i) => i.item_id);
  if (new Set(itemIds).size !== itemIds.length)
    return { ok: false, error: "Duplicate items are not allowed" };

  const { data: countingRows } = await supabase
    .from("stock_count_items")
    .select("item_id, item:items(name), count:stock_counts!inner(status)")
    .in("item_id", itemIds)
    .eq("count.status", "counting");

  if (countingRows && countingRows.length > 0) {
    return {
      ok: false,
      error: `${formatConflictNames(countingRows as unknown as CountConflictRow[])} is being counted. Finish the stock count before recording stock in/out.`,
    };
  }

  // Fetch all items at once
  const { data: dbItems } = await supabase
    .from("items")
    .select("id, name, unit, on_hand, reserved, purchase_unit, purchase_unit_qty, item_unit_conversions(from_unit, factor, to_unit)")
    .in("id", itemIds);

  if (!dbItems || dbItems.length !== itemIds.length)
    return { ok: false, error: "One or more items not found" };

  const ledgerType = direction === "in" ? "adjustment_in" : "adjustment_out";

  // Validate every line before writing anything. items.on_hand has a CHECK
  // (on_hand >= 0): a stock-out larger than on hand used to fail that update
  // silently while the adjustment + ledger rows were still written.
  for (const it of items) {
    const dbItem = dbItems.find((d) => d.id === it.item_id)!;
    const delta = convertToItemUnit(it.qty, it.unit, dbItem);
    if (direction === "out" && Number(dbItem.on_hand) - delta < 0) {
      const name = (dbItem as { name?: string }).name ?? "Item";
      return {
        ok: false,
        error: `${name}: stok tidak cukup (on hand ${Number(dbItem.on_hand)} ${dbItem.unit}, keluar ${delta} ${dbItem.unit})`,
      };
    }
  }

  for (const it of items) {
    const dbItem = dbItems.find((d) => d.id === it.item_id)!;
    const delta = convertToItemUnit(it.qty, it.unit, dbItem);
    const signedDelta = direction === "in" ? delta : -delta;
    const newOnHand = Number(dbItem.on_hand) + signedDelta;
    const currentReserved = Number(dbItem.reserved);

    // Insert adjustment record
    const { data: adj, error: adjError } = await supabase
      .from("stock_adjustments")
      .insert({
        item_id: it.item_id,
        direction,
        qty: it.qty,
        unit: it.unit,
        reason: reason.trim(),
        note: noteText,
        batch_id: batchId,
        number: nextNumber,
        adjustment_date,
        created_by: profileId,
      })
      .select("id")
      .single();

    if (adjError || !adj) return { ok: false, error: adjError?.message ?? "Failed to save adjustment" };

    const { error: itemError } = await supabase
      .from("items")
      .update({ on_hand: newOnHand, updated_by: profileId })
      .eq("id", it.item_id);
    if (itemError) return { ok: false, error: itemError.message };

    await supabase.from("stock_ledger").insert({
      item_id: it.item_id,
      type: ledgerType,
      ref_id: adj.id,
      qty_delta: signedDelta,
      on_hand_after: newOnHand,
      reserved_after: currentReserved,
      note: noteText ? `${reason.trim()}: ${noteText}` : reason.trim(),
      created_by: profileId,
    });

    // Update local on_hand for subsequent iterations
    dbItem.on_hand = newOnHand;
  }

  return { ok: true };
}
