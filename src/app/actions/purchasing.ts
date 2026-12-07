"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { recomputeRequestStatus, updatePurchaseRequestItemCore } from "@/lib/ops/purchase-requests";
import { todayJakarta } from "@/lib/reports";
import { can, P } from "@/lib/permissions";
import { convertToItemUnit } from "@/lib/units";

type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

const requestItemSchema = z.object({
  item_id: z.string().uuid(),
  qty: z.coerce.number().positive().optional().nullable(),
  unit: z.string().min(1).optional().nullable(),
});

const createRequestSchema = z.object({
  note: z.string().max(500).optional(),
  supplier_id: z.string().uuid().nullable().optional(),
  items: z.array(requestItemSchema).min(1, "Add at least one item"),
  draft: z.boolean().optional(),
});

type RequestItemInput = { item_id: string; qty?: number | null; unit?: string | null };

/**
 * Build purchase_request_items insert rows, snapshotting each item's available
 * stock (on_hand - reserved, in its base unit) at request time so it never
 * drifts as stock later changes.
 */
async function withAvailableSnapshot(
  supabase: Awaited<ReturnType<typeof createClient>>,
  requestId: string,
  items: RequestItemInput[],
) {
  const itemIds = [...new Set(items.map((i) => i.item_id))];
  const { data: stockRows } = await supabase
    .from("items")
    .select("id, unit, on_hand, reserved")
    .in("id", itemIds);
  const stock = new Map(
    ((stockRows ?? []) as { id: string; unit: string; on_hand: number; reserved: number }[]).map((s) => [s.id, s]),
  );
  return items.map((it) => {
    const s = stock.get(it.item_id);
    return {
      request_id: requestId,
      item_id: it.item_id,
      qty: it.qty ?? null,
      unit: it.unit ?? null,
      available_snapshot: s ? Number(s.on_hand) - Number(s.reserved) : null,
      available_unit: s ? s.unit : null,
    };
  });
}

export async function createPurchaseRequest(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_REQUEST)) return { ok: false, error: "No permission" };

  const parsed = createRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { note, supplier_id, items, draft } = parsed.data;

  const itemIds = items.map((i) => i.item_id);
  if (new Set(itemIds).size !== itemIds.length)
    return { ok: false, error: "Duplicate items are not allowed in a single request" };

  if (!draft && items.some((i) => !i.qty || !i.unit))
    return { ok: false, error: "All items must have a quantity and unit before submitting" };

  const supabase = await createClient();

  const { data: req, error } = await supabase
    .from("purchase_requests")
    .insert({
      note: note || null,
      supplier_id: supplier_id ?? null,
      status: draft ? "draft" : "pending",
      created_by: profile.id,
      updated_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !req) return { ok: false, error: error?.message ?? "Failed to create request" };

  const rows = await withAvailableSnapshot(supabase, req.id, items);
  const { error: itemsError } = await supabase.from("purchase_request_items").insert(rows);

  if (itemsError) return { ok: false, error: itemsError.message };

  revalidatePath("/purchasing/requests");
  return { ok: true, id: req.id };
}

export async function updatePurchaseRequest(id: string, raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_REQUEST)) return { ok: false, error: "No permission" };

  const parsed = createRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { note, supplier_id, items, draft } = parsed.data;

  const itemIds = items.map((i) => i.item_id);
  if (new Set(itemIds).size !== itemIds.length)
    return { ok: false, error: "Duplicate items are not allowed in a single request" };

  if (!draft && items.some((i) => !i.qty || !i.unit))
    return { ok: false, error: "All items must have a quantity and unit before submitting" };

  const supabase = await createClient();

  const { data: req } = await supabase
    .from("purchase_requests")
    .select("created_by, status")
    .eq("id", id)
    .maybeSingle();

  if (!req) return { ok: false, error: "Request not found" };
  if (req.status !== "draft") return { ok: false, error: "Only draft requests can be edited" };
  if (req.created_by !== profile.id && !can(profile, P.PURCHASING_APPROVE))
    return { ok: false, error: "Not authorized" };

  // Replace all items
  const { error: delError } = await supabase
    .from("purchase_request_items")
    .delete()
    .eq("request_id", id);
  if (delError) return { ok: false, error: delError.message };

  const rows = await withAvailableSnapshot(supabase, id, items);
  const { error: insertError } = await supabase.from("purchase_request_items").insert(rows);
  if (insertError) return { ok: false, error: insertError.message };

  const { error } = await supabase
    .from("purchase_requests")
    .update({
      note: note || null,
      supplier_id: supplier_id ?? null,
      status: draft ? "draft" : "pending",
      updated_by: profile.id,
    })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/purchasing/requests");
  revalidatePath(`/purchasing/requests/${id}`);
  return { ok: true, id };
}

export async function submitDraftRequest(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_REQUEST)) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  // Only creator or admin can submit
  const { data: req } = await supabase
    .from("purchase_requests")
    .select("created_by, status")
    .eq("id", id)
    .maybeSingle();

  if (!req) return { ok: false, error: "Request not found" };
  if (req.status !== "draft") return { ok: false, error: "Request is not a draft" };
  if (req.created_by !== profile.id && !can(profile, P.PURCHASING_APPROVE))
    return { ok: false, error: "Not authorized" };

  const { error } = await supabase
    .from("purchase_requests")
    .update({ status: "pending", updated_by: profile.id })
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/purchasing/requests");
  revalidatePath(`/purchasing/requests/${id}`);
  return { ok: true };
}

export async function reviewPurchaseRequest(
  id: string,
  action: "approved" | "rejected"
): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_APPROVE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("purchase_requests")
    .update({ status: action, reviewed_by: profile.id, reviewed_at: new Date().toISOString(), updated_by: profile.id })
    .eq("id", id)
    .eq("status", "pending");

  if (error) return { ok: false, error: error.message };

  revalidatePath("/purchasing/requests");
  revalidatePath(`/purchasing/requests/${id}`);
  return { ok: true };
}

/**
 * Approver edits a single requested item inline (change qty, assign a supplier,
 * or approve/reject it). Logic lives in @/lib/ops/purchase-requests.
 */
export async function updatePurchaseRequestItem(itemId: string, raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_APPROVE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const res = await updatePurchaseRequestItemCore(supabase, profile.id, itemId, raw);
  if (!res.ok) return res;

  revalidatePath("/purchasing/requests");
  return res;
}

const purchaseItemSchema = z.object({
  item_id: z.string().uuid(),
  qty_requested: z.coerce.number().positive().nullable().optional(),
  requested_unit: z.string().optional().nullable(),
  qty_purchased: z.coerce.number().positive(),
  unit: z.string().min(1),
  cost_per_unit: z.coerce.number().min(0).nullable().optional(),
  cost_total: z.coerce.number().min(0).nullable().optional(),
  row_note: z.string().max(300).optional().nullable(),
});

const createPurchaseSchema = z.object({
  purchase_request_ids: z.array(z.string().uuid()).optional(),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(500).optional(),
  supplier_id: z.string().uuid().nullable().optional(),
  items: z.array(purchaseItemSchema).min(1, "Add at least one item"),
});

type StockInLine = { item_id: string; qty_purchased: number; unit: string; cost_per_unit?: number | null; cost_total?: number | null; row_note?: string | null };

/**
 * Add what a purchase order brought in to the stock: on hand, the last and
 * the weighted average purchase cost, and a stock ledger line per item. Runs
 * when an order is received (or a purchase is recorded as received at once).
 */
async function stockIn(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  purchaseId: string,
  items: StockInLine[],
) {
  const itemIds = [...new Set(items.map((it) => it.item_id))];
  const { data: dbItems } = await supabase
    .from("items")
    .select("id, unit, on_hand, reserved, purchase_unit, purchase_unit_qty, item_unit_conversions(from_unit, factor, to_unit)")
    .in("id", itemIds);

  if (dbItems) {
    for (const it of items) {
      const dbItem = dbItems.find((d) => d.id === it.item_id);
      // Nothing came in for this line (received 0): no stock to add.
      if (!dbItem || !it.qty_purchased) continue;
      const delta = convertToItemUnit(it.qty_purchased, it.unit, dbItem);
      const newOnHand = Number(dbItem.on_hand) + delta;
      const currentReserved = Number(dbItem.reserved);

      // Compute last_purchase_cost per item's default unit
      let lastCost: number | null = null;
      const costTotal = it.cost_total ?? (it.cost_per_unit != null ? it.cost_per_unit * it.qty_purchased : null);
      if (costTotal != null && costTotal > 0) {
        const qtyInItemUnit = convertToItemUnit(it.qty_purchased, it.unit, dbItem);
        if (qtyInItemUnit > 0) lastCost = costTotal / qtyInItemUnit;
      }

      // Recompute weighted average purchase cost from all purchase_items for this item
      const { data: allPurchaseItems } = await supabase
        .from("purchase_items")
        .select("qty_purchased, unit, cost_per_unit, cost_total")
        .eq("item_id", it.item_id);

      let avgCost: number | null = null;
      if (allPurchaseItems && allPurchaseItems.length > 0) {
        let totalCost = 0;
        let totalQty = 0;
        for (const pi of allPurchaseItems) {
          const piCostTotal = pi.cost_total ?? (pi.cost_per_unit != null ? pi.cost_per_unit * Number(pi.qty_purchased) : null);
          if (piCostTotal == null || piCostTotal <= 0) continue;
          const piQtyBase = convertToItemUnit(Number(pi.qty_purchased), pi.unit, dbItem);
          totalCost += piCostTotal;
          totalQty += piQtyBase;
        }
        if (totalQty > 0) avgCost = totalCost / totalQty;
      }

      const update: Record<string, unknown> = { on_hand: newOnHand, updated_by: profileId };
      if (lastCost != null) update.last_purchase_cost = lastCost;
      if (avgCost != null) update.avg_purchase_cost = avgCost;

      await supabase.from("items").update(update).eq("id", it.item_id);

      // Log to stock ledger
      await supabase.from("stock_ledger").insert({
        item_id: it.item_id,
        type: "purchase",
        ref_id: purchaseId,
        qty_delta: delta,
        on_hand_after: newOnHand,
        reserved_after: currentReserved,
        note: it.row_note || null,
        created_by: profileId,
      });

      dbItem.on_hand = newOnHand;
    }
  }

}

export async function createPurchase(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_PURCHASE)) return { ok: false, error: "No permission" };

  const parsed = createPurchaseSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { purchase_request_ids, transaction_date, note, supplier_id, items } = parsed.data;

  const supabase = await createClient();

  const { data: purchase, error } = await supabase
    .from("purchases")
    .insert({
      transaction_date,
      note: note || null,
      supplier_id: supplier_id ?? null,
      // Recorded by hand after buying: ordered and received at once.
      status: "received",
      received_on: transaction_date,
      received_by: profile.id,
      updated_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !purchase) return { ok: false, error: error?.message ?? "Failed to create purchase" };

  // Link to purchase requests (many-to-many)
  if (purchase_request_ids && purchase_request_ids.length > 0) {
    const { error: prLinkError } = await supabase.from("purchase_purchase_requests").insert(
      purchase_request_ids.map((prId) => ({ purchase_id: purchase.id, purchase_request_id: prId }))
    );
    if (prLinkError) return { ok: false, error: prLinkError.message };
  }

  const { error: itemsError } = await supabase.from("purchase_items").insert(
    items.map((it) => ({
      purchase_id: purchase.id,
      item_id: it.item_id,
      qty_requested: it.qty_requested ?? null,
      requested_unit: it.requested_unit ?? null,
      qty_ordered: it.qty_purchased,
      qty_purchased: it.qty_purchased,
      unit: it.unit,
      cost_per_unit: it.cost_per_unit ?? null,
      cost_total: it.cost_total ?? null,
      row_note: it.row_note || null,
    }))
  );

  if (itemsError) return { ok: false, error: itemsError.message };

  await stockIn(supabase, profile.id, purchase.id, items);

  revalidatePath("/purchasing/purchases");
  revalidatePath("/inventory", "layout");
  return { ok: true, id: purchase.id };
}

export async function deletePurchaseRequest(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_REQUEST)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { error } = await supabase.from("purchase_requests").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/purchasing/requests");
  return { ok: true };
}

const addRequestItemSchema = z.object({
  item_id: z.string().uuid(),
  qty: z.coerce.number().positive("Qty must be more than 0"),
  unit: z.string().min(1, "Choose a unit"),
  supplier_id: z.string().uuid({ message: "Choose a supplier" }),
});

/**
 * An approver adds an item the requester didn't ask for: it goes in approved,
 * with no requested qty, the approved qty and its supplier.
 */
export async function addPurchaseRequestItem(requestId: string, raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_APPROVE)) return { ok: false, error: "No permission" };
  const parsed = addRequestItemSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { item_id, qty, unit, supplier_id } = parsed.data;

  const supabase = await createClient();
  const { data: existing } = await supabase.from("purchase_request_items").select("id").eq("request_id", requestId).eq("item_id", item_id).maybeSingle();
  if (existing) return { ok: false, error: "This item is already on the request" };

  const [row] = await withAvailableSnapshot(supabase, requestId, [{ item_id, qty: null, unit }]);
  const { error } = await supabase.from("purchase_request_items").insert({ ...row, status: "approved", approved_qty: qty, supplier_id });
  if (error) return { ok: false, error: error.message };
  await recomputeRequestStatus(supabase, requestId, profile.id);

  revalidatePath("/purchasing/requests");
  revalidatePath(`/purchasing/requests/${requestId}`);
  return { ok: true };
}

type OrderableItem = {
  id: string;
  item_id: string;
  qty: number | null;
  approved_qty: number | null;
  unit: string;
  supplier_id: string | null;
};

/**
 * Make the purchase orders of a request: its approved items not on an order
 * yet, one ordered purchase order per supplier, at the approved qty. Returns
 * how many orders were made.
 */
export async function createPurchaseOrdersFromRequest(requestId: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_PURCHASE) && !can(profile, P.PURCHASING_APPROVE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("purchase_request_items")
    .select("id, item_id, qty, approved_qty, unit, supplier_id")
    .eq("request_id", requestId)
    .eq("status", "approved");
  const approved = (rows ?? []) as OrderableItem[];
  if (approved.length === 0) return { ok: false, error: "No approved items to order" };

  const { data: ordered } = await supabase
    .from("purchase_items")
    .select("request_item_id, purchase:purchases!inner(status)")
    .in("request_item_id", approved.map((a) => a.id))
    .neq("purchase.status", "cancelled");
  const onOrder = new Set(((ordered ?? []) as { request_item_id: string }[]).map((o) => o.request_item_id));
  const todo = approved.filter((a) => !onOrder.has(a.id));
  if (todo.length === 0) return { ok: false, error: "Every approved item is already on a purchase order" };
  if (todo.some((a) => !a.supplier_id)) return { ok: false, error: "Choose a supplier for every approved item first" };

  const bySupplier = new Map<string, OrderableItem[]>();
  for (const a of todo) bySupplier.set(a.supplier_id!, [...(bySupplier.get(a.supplier_id!) ?? []), a]);

  const today = todayJakarta();
  for (const [supplierId, lines] of bySupplier) {
    const { data: po, error } = await supabase
      .from("purchases")
      .insert({ transaction_date: today, supplier_id: supplierId, status: "ordered", updated_by: profile.id })
      .select("id")
      .single();
    if (error || !po) return { ok: false, error: error?.message ?? "Couldn't create the purchase order" };
    const { error: linkError } = await supabase.from("purchase_purchase_requests").insert({ purchase_id: po.id, purchase_request_id: requestId });
    if (linkError) return { ok: false, error: linkError.message };
    const { error: itemsError } = await supabase.from("purchase_items").insert(
      lines.map((l) => ({
        purchase_id: po.id,
        item_id: l.item_id,
        request_item_id: l.id,
        qty_requested: l.qty,
        requested_unit: l.qty != null ? l.unit : null,
        qty_ordered: l.approved_qty ?? l.qty,
        qty_purchased: null,
        unit: l.unit,
      })),
    );
    if (itemsError) return { ok: false, error: itemsError.message };
  }

  revalidatePath("/purchasing/requests");
  revalidatePath(`/purchasing/requests/${requestId}`);
  revalidatePath("/purchasing/purchases");
  return { ok: true, count: bySupplier.size };
}

const receiveSchema = z.object({
  received_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date it came in"),
  note: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        id: z.string().uuid(),
        qty_received: z.coerce.number().min(0, "Qty can't be below 0"),
        cost_per_unit: z.coerce.number().min(0).nullable().optional(),
        cost_total: z.coerce.number().min(0).nullable().optional(),
        row_note: z.string().max(300).optional().nullable(),
      }),
    )
    .min(1),
});

/** Receive an ordered purchase order: what came in and its cost, then the stock goes up. */
export async function receivePurchaseOrder(id: string, raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_PURCHASE)) return { ok: false, error: "No permission" };
  const parsed = receiveSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { received_on, note, items } = parsed.data;
  if (!items.some((i) => i.qty_received > 0)) return { ok: false, error: "Enter what came in for at least one item" };

  const supabase = await createClient();
  const { data: po } = await supabase.from("purchases").select("status, note, purchase_items(id, item_id, unit)").eq("id", id).maybeSingle();
  if (!po) return { ok: false, error: "Purchase order not found" };
  if (po.status !== "ordered") return { ok: false, error: "Only an ordered purchase order can be received" };
  const lines = (po.purchase_items ?? []) as { id: string; item_id: string; unit: string }[];

  // Take the order first, so receiving twice at once can't add the stock twice.
  const { data: taken, error: takeError } = await supabase
    .from("purchases")
    .update({ status: "received", received_on, received_by: profile.id, note: note === undefined ? po.note : note || null, updated_by: profile.id })
    .eq("id", id)
    .eq("status", "ordered")
    .select("id");
  if (takeError) return { ok: false, error: takeError.message };
  if (!taken?.length) return { ok: false, error: "This purchase order was already received" };

  const stock: StockInLine[] = [];
  for (const it of items) {
    const line = lines.find((l) => l.id === it.id);
    if (!line) continue;
    const { error } = await supabase
      .from("purchase_items")
      .update({ qty_purchased: it.qty_received, cost_per_unit: it.cost_per_unit ?? null, cost_total: it.cost_total ?? null, row_note: it.row_note || null })
      .eq("id", it.id);
    if (error) return { ok: false, error: error.message };
    stock.push({ item_id: line.item_id, qty_purchased: it.qty_received, unit: line.unit, cost_per_unit: it.cost_per_unit, cost_total: it.cost_total, row_note: it.row_note });
  }
  await stockIn(supabase, profile.id, id, stock);

  revalidatePath("/purchasing/purchases");
  revalidatePath(`/purchasing/purchases/${id}`);
  revalidatePath("/inventory", "layout");
  return { ok: true, id };
}

/** Cancel an ordered purchase order; its request items can go on a new order. */
export async function cancelPurchaseOrder(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.PURCHASING_PURCHASE)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("purchases").update({ status: "cancelled", updated_by: profile.id }).eq("id", id).eq("status", "ordered").select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Only an ordered purchase order can be cancelled" };
  revalidatePath("/purchasing/purchases");
  revalidatePath(`/purchasing/purchases/${id}`);
  revalidatePath("/purchasing/requests");
  return { ok: true, id };
}
