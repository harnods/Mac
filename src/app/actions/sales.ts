"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { applySalesConsumption } from "@/lib/sales-stock";

type ActionResult = { ok: true; id: string } | { ok: false; error: string };

// Restaurant charges: service charge on gross (before discount), PB1 tax on the
// discounted amount plus service charge.
const SERVICE_CHARGE_RATE = 0.05;
const TAX_RATE = 0.10;

const paymentSchema = z.object({
  method: z.string().trim().min(1, "Payment method is required").max(60),
  amount: z.coerce.number().nonnegative(),
});

const createSalesEntrySchema = z.object({
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  shift: z.string().trim().max(60).optional(),
  total_discount: z.coerce.number().nonnegative().optional().default(0),
  payments: z.array(paymentSchema).optional().default([]),
  notes: z.string().max(500).optional(),
  items: z.array(
    z.object({
      product_id: z.string().uuid(),
      // The variant sold (Americano - Iced); required for a product with variants.
      variant_id: z.string().uuid().nullish(),
      qty: z.coerce.number().positive(),
      unit: z.string().min(1),
    })
  ).min(1, "Add at least one product"),
});

export async function createSalesEntry(raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SALES_CREATE)) return { ok: false, error: "No permission" };

  const parsed = createSalesEntrySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { entry_date, shift, total_discount, payments, notes, items } = parsed.data;

  // One line per product, or per variant of a product.
  const lineKeys = items.map((i) => `${i.product_id}:${i.variant_id ?? ""}`);
  if (new Set(lineKeys).size !== lineKeys.length)
    return { ok: false, error: "Duplicate products are not allowed" };
  const productIds = [...new Set(items.map((i) => i.product_id))];

  const supabase = await createClient();

  // Gross sales = Σ qty × selling price (the variant's own price when the
  // product prices per variant), snapshotted per line and on the entry so it
  // stays correct if prices change later. Service charge is 5% of gross
  // (before discount); PB1 tax is 10% of (gross − discount + service charge);
  // net = gross − discount + SC + tax.
  const [{ data: priceRows }, { data: variantRows }] = await Promise.all([
    supabase.from("items").select("id, sell_price, variant_price_each").in("id", productIds),
    supabase.from("product_variants").select("id, product_id, price, is_active").in("product_id", productIds),
  ]);
  const productMap = new Map(
    ((priceRows ?? []) as { id: string; sell_price: number | null; variant_price_each: boolean }[]).map((p) => [p.id, p]),
  );
  const variants = (variantRows ?? []) as { id: string; product_id: string; price: number | null; is_active: boolean }[];
  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const hasVariants = new Set(variants.filter((v) => v.is_active).map((v) => v.product_id));
  for (const it of items) {
    if (it.variant_id) {
      const v = variantMap.get(it.variant_id);
      if (!v || v.product_id !== it.product_id) return { ok: false, error: "Choose a variant of this product." };
    } else if (hasVariants.has(it.product_id)) {
      return { ok: false, error: "Choose which variant was sold." };
    }
  }
  const unitPriceOf = (it: (typeof items)[number]) => {
    const p = productMap.get(it.product_id);
    const base = Number(p?.sell_price ?? 0);
    const v = it.variant_id ? variantMap.get(it.variant_id) : null;
    return p?.variant_price_each && v?.price != null ? Number(v.price) : base;
  };
  const grossSales = items.reduce((sum, it) => sum + it.qty * unitPriceOf(it), 0);
  const discount = Math.min(total_discount, grossSales);
  const serviceCharge = Math.round(grossSales * SERVICE_CHARGE_RATE);
  const taxTotal = Math.round((grossSales - discount + serviceCharge) * TAX_RATE);
  const netSales = grossSales - discount + serviceCharge + taxTotal;

  // Payments (how net sales was collected) must reconcile to net sales.
  if (payments.length) {
    const paySum = payments.reduce((s, p) => s + p.amount, 0);
    if (Math.round(paySum) !== Math.round(netSales))
      return { ok: false, error: `Payments (Rp${Math.round(paySum).toLocaleString("id-ID")}) must equal net sales (Rp${Math.round(netSales).toLocaleString("id-ID")})` };
  }

  // Create the sales entry
  const { data: entry, error: entryError } = await supabase
    .from("sales_entries")
    .insert({
      entry_date,
      shift: shift || null,
      notes: notes || null,
      gross_sales: grossSales,
      total_discount: discount,
      service_charge: serviceCharge,
      tax_total: taxTotal,
      net_sales: netSales,
      created_by: profile.id,
    })
    .select("id")
    .single();

  if (entryError || !entry) return { ok: false, error: entryError?.message ?? "Failed to create sales entry" };

  // Payment split
  if (payments.length) {
    const { error: payError } = await supabase
      .from("sales_entry_payments")
      .insert(payments.map((p) => ({ entry_id: entry.id, method: p.method, amount: p.amount })));
    if (payError) return { ok: false, error: payError.message };
  }

  // Insert line items
  const { error: lineError } = await supabase
    .from("sales_entry_items")
    .insert(items.map((it) => ({
      entry_id: entry.id,
      product_id: it.product_id,
      variant_id: it.variant_id ?? null,
      qty: it.qty,
      unit: it.unit,
      unit_price: unitPriceOf(it),
    })));

  if (lineError) return { ok: false, error: lineError.message };

  // Deduct ingredient stock consumed by the sold products (shared with POS settle).
  await applySalesConsumption(supabase, {
    entryId: entry.id,
    items,
    profileId: profile.id,
    note: `Sales entry ${entry_date}`,
  });

  revalidatePath("/sales");
  revalidatePath("/inventory", "layout");
  return { ok: true, id: entry.id };
}

const updateSalesEntrySchema = z.object({
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  shift: z.string().trim().max(60).optional(),
  total_discount: z.coerce.number().nonnegative().optional().default(0),
  payments: z.array(paymentSchema).optional().default([]),
  notes: z.string().max(500).optional(),
});

/**
 * Edit a sales entry's header (date, shift, notes) and total discount, and
 * recompute the money breakdown. Gross is unchanged (line items are fixed), so
 * this touches no stock. To change sold products, delete and re-create.
 */
export async function updateSalesEntry(id: string, raw: unknown): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SALES_EDIT)) return { ok: false, error: "No permission" };

  const parsed = updateSalesEntrySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { entry_date, shift, total_discount, payments, notes } = parsed.data;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("sales_entries")
    .select("gross_sales")
    .eq("id", id)
    .maybeSingle();
  if (!existing) return { ok: false, error: "Sales entry not found" };

  const grossSales = Number(existing.gross_sales);
  const discount = Math.min(total_discount, grossSales);
  const serviceCharge = Math.round(grossSales * SERVICE_CHARGE_RATE);
  const taxTotal = Math.round((grossSales - discount + serviceCharge) * TAX_RATE);
  const netSales = grossSales - discount + serviceCharge + taxTotal;

  if (payments.length) {
    const paySum = payments.reduce((s, p) => s + p.amount, 0);
    if (Math.round(paySum) !== Math.round(netSales))
      return { ok: false, error: `Payments (Rp${Math.round(paySum).toLocaleString("id-ID")}) must equal net sales (Rp${Math.round(netSales).toLocaleString("id-ID")})` };
  }

  const { error } = await supabase
    .from("sales_entries")
    .update({
      entry_date,
      shift: shift || null,
      notes: notes || null,
      total_discount: discount,
      service_charge: serviceCharge,
      tax_total: taxTotal,
      net_sales: netSales,
    })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };

  // Replace the payment split.
  await supabase.from("sales_entry_payments").delete().eq("entry_id", id);
  if (payments.length) {
    const { error: payError } = await supabase
      .from("sales_entry_payments")
      .insert(payments.map((p) => ({ entry_id: id, method: p.method, amount: p.amount })));
    if (payError) return { ok: false, error: payError.message };
  }

  revalidatePath("/sales");
  revalidatePath(`/sales/${id}`);
  return { ok: true, id };
}

export async function deleteSalesEntry(id: string): Promise<ActionResult> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, P.SALES_DELETE)) return { ok: false, error: "No permission" };

  const supabase = await createClient();

  const { data: entry } = await supabase
    .from("sales_entries")
    .select("entry_date")
    .eq("id", id)
    .maybeSingle();

  if (!entry) return { ok: false, error: "Sales entry not found" };

  // Put back exactly what this entry took (its sales_consumption movements),
  // net of anything already put back, so recipe or variant changes since then
  // do not matter, and an entry that took nothing (an import) restores nothing.
  const { data: moves } = await supabase
    .from("stock_ledger")
    .select("item_id, type, qty_delta")
    .eq("ref_id", id)
    .in("type", ["sales_consumption", "sales_reversal"]);
  const taken = new Map<string, number>();
  for (const m of (moves ?? []) as { item_id: string; type: string; qty_delta: number }[]) {
    taken.set(m.item_id, (taken.get(m.item_id) ?? 0) - Number(m.qty_delta));
  }
  const itemIds = [...taken.entries()].filter(([, qty]) => qty > 1e-9).map(([itemId]) => itemId);
  const { data: stockRows } = itemIds.length
    ? await supabase.from("items").select("id, on_hand, reserved").in("id", itemIds)
    : { data: [] };

  for (const item of (stockRows ?? []) as { id: string; on_hand: number; reserved: number }[]) {
    const totalDelta = taken.get(item.id) ?? 0;
    const newOnHand = Number(item.on_hand) + totalDelta;

    await supabase
      .from("items")
      .update({ on_hand: newOnHand, updated_by: profile.id })
      .eq("id", item.id);

    await supabase.from("stock_ledger").insert({
      item_id: item.id,
      type: "sales_reversal",
      ref_id: id,
      qty_delta: totalDelta,
      on_hand_after: newOnHand,
      reserved_after: Number(item.reserved),
      note: `Sales entry ${entry.entry_date} deleted, stock restored`,
      created_by: profile.id,
    });
  }

  const { error: deleteError } = await supabase.from("sales_entries").delete().eq("id", id);
  if (deleteError) return { ok: false, error: deleteError.message };

  revalidatePath("/sales");
  revalidatePath("/inventory", "layout");
  return { ok: true, id };
}
