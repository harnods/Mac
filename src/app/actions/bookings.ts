"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { rawServiceClient } from "@/lib/supabase/tenant";
import { tenantAdminFor } from "@/lib/tenant";
import { todayJakarta } from "@/lib/reports";
import { bookingClashes, isBookingCode, type BookingStatus, type ClashBooking } from "@/lib/bookings";

type Result = { ok: true; id: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Enter a time");
const bookingSchema = z
  .object({
    kind: z.enum(["reservation", "event"]),
    customer_name: z.string().trim().min(1, "Enter the customer's name").max(120),
    customer_phone: z.string().trim().max(40).default(""),
    booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
    start_time: time,
    end_time: time,
    pax: z.coerce.number().int("Enter whole guests").min(1, "At least 1 guest").max(10000),
    notes: z.string().trim().max(2000).default(""),
  })
  .refine((v) => v.end_time > v.start_time, { path: ["end_time"], message: "Ends after it starts" });

export type BookingInput = z.input<typeof bookingSchema>;

function fieldErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "");
    if (k && !out[k]) out[k] = i.message;
  }
  return out;
}

/** The other bookings that day and the capacity, for the clash check. */
async function sameDay(supabase: SupabaseClient, date: string): Promise<{ others: ClashBooking[]; capacity: number | null }> {
  const [{ data }, { data: settings }] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, number, kind, customer_name, booking_date, start_time, end_time, pax, status")
      .eq("booking_date", date),
    supabase.from("business_settings").select("booking_capacity").eq("id", 1).maybeSingle(),
  ]);
  return {
    others: (data ?? []) as ClashBooking[],
    capacity: (settings as { booking_capacity?: number | null } | null)?.booking_capacity ?? null,
  };
}

/** Clashes for a booking being written (shown on the form while it's filled in; saving still allowed). */
export async function checkBookingClashes(input: BookingInput & { id?: string }): Promise<string[]> {
  const profile = await getCurrentProfile();
  if (!profile || !(can(profile, P.BOOKINGS_CREATE) || can(profile, P.BOOKINGS_EDIT))) return [];
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return [];
  const supabase = await createClient();
  const { others, capacity } = await sameDay(supabase, parsed.data.booking_date);
  return bookingClashes({ ...parsed.data, id: input.id }, others, capacity);
}

/** Create a booking (id null) or change one. */
export async function saveBooking(id: string | null, input: BookingInput): Promise<Result> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, error: "Not authenticated" };
  if (!can(profile, id ? P.BOOKINGS_EDIT : P.BOOKINGS_CREATE)) return { ok: false, error: "No permission" };
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const supabase = await createClient();
  const row = { ...v, notes: v.notes || null, updated_by: profile.id, updated_at: new Date().toISOString() };
  if (id) {
    const { data, error } = await supabase.from("bookings").update(row).eq("id", id).select("id");
    if (error) return { ok: false, error: error.message };
    if (!data?.length) return { ok: false, error: "Booking not found" };
  } else {
    const { data, error } = await supabase.from("bookings").insert({ ...row, created_by: profile.id }).select("id").single();
    if (error || !data) return { ok: false, error: error?.message ?? "Couldn't save the booking" };
    id = data.id as string;
  }
  revalidatePath("/bookings");
  return { ok: true, id: id! };
}

export async function setBookingStatus(id: string, status: BookingStatus): Promise<Result> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) return { ok: false, error: "No permission" };
  if (!["new", "confirmed", "completed", "cancelled"].includes(status)) return { ok: false, error: "Unknown status" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .update({ status, updated_by: profile.id, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Booking not found" };
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${id}`);
  return { ok: true, id };
}

export async function deleteBooking(id: string): Promise<Result> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_DELETE)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("bookings").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Booking not found" };
  revalidatePath("/bookings");
  return { ok: true, id };
}

// ─── The pre-order ────────────────────────────────────────────────────────────

const linesSchema = z
  .array(z.object({ product_id: z.string().uuid(), variant_id: z.string().uuid().nullish(), qty: z.coerce.number().positive().max(10000) }))
  .max(300);

/**
 * Price the lines from the menu as it is today: only active, sellable products
 * (not add-ons); a product with variants needs one of its own variants, priced
 * at the variant's price when the product prices per variant.
 */
async function priceLines(db: SupabaseClient, raw: unknown): Promise<{ ok: true; lines: { product_id: string; variant_id: string | null; qty: number; unit_price: number }[] } | { ok: false; error: string }> {
  const parsed = linesSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Check the quantities" };
  const lines = parsed.data;
  const ids = [...new Set(lines.map((l) => l.product_id))];
  if (!ids.length) return { ok: true, lines: [] };
  const [{ data: products }, { data: variants }] = await Promise.all([
    db.from("items").select("id, sell_price, variant_price_each, is_sellable, is_addon, status, type, deleted_at").in("id", ids),
    db.from("product_variants").select("id, product_id, price, is_active").in("product_id", ids),
  ]);
  const productById = new Map(((products ?? []) as { id: string; sell_price: number | null; variant_price_each: boolean; is_sellable: boolean; is_addon: boolean; status: string | null; type: string; deleted_at: string | null }[]).map((p) => [p.id, p]));
  const vs = (variants ?? []) as { id: string; product_id: string; price: number | null; is_active: boolean }[];
  const out: { product_id: string; variant_id: string | null; qty: number; unit_price: number }[] = [];
  const seen = new Map<string, number>();
  for (const l of lines) {
    const p = productById.get(l.product_id);
    if (!p || p.type !== "product" || p.deleted_at || !p.is_sellable || p.is_addon || (p.status ?? "active") !== "active") {
      return { ok: false, error: "A product isn't on the menu any more. Refresh and try again." };
    }
    const own = vs.filter((v) => v.product_id === p.id && v.is_active);
    let variant: (typeof vs)[number] | null = null;
    if (own.length) {
      variant = own.find((v) => v.id === l.variant_id) ?? null;
      if (!variant) return { ok: false, error: "Choose a variant for each product that has them." };
    }
    const unit_price = p.variant_price_each && variant?.price != null ? Number(variant.price) : Number(p.sell_price ?? 0);
    // The same product and variant twice adds up.
    const key = `${p.id}:${variant?.id ?? ""}`;
    if (seen.has(key)) out[seen.get(key)!].qty += l.qty;
    else {
      seen.set(key, out.length);
      out.push({ product_id: p.id, variant_id: variant?.id ?? null, qty: l.qty, unit_price });
    }
  }
  return { ok: true, lines: out };
}

/** Replace a booking's pre-order (from the back office). */
export async function saveBookingItems(id: string, raw: unknown): Promise<Result> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const priced = await priceLines(supabase, raw);
  if (!priced.ok) return priced;
  const { error: delErr } = await supabase.from("booking_items").delete().eq("booking_id", id);
  if (delErr) return { ok: false, error: delErr.message };
  if (priced.lines.length) {
    const { error } = await supabase.from("booking_items").insert(priced.lines.map((l) => ({ ...l, booking_id: id })));
    if (error) return { ok: false, error: error.message };
  }
  await supabase.from("bookings").update({ updated_by: profile.id, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath(`/bookings/${id}`);
  return { ok: true, id };
}

export type PublicBooking = {
  id: string;
  tenantId: string;
  code: string;
  kind: "reservation" | "event";
  firstName: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: number;
  status: BookingStatus;
  order_note: string | null;
  ordered_at: string | null;
  open: boolean;
  items: { product_id: string; variant_id: string | null; qty: number }[];
};

/**
 * The booking behind a link code, for the customer's page. Only the first name
 * is shown (the code is short, so it gives little away). The pre-order stays
 * open while the booking is new or confirmed and its day hasn't passed.
 */
export async function getPublicBooking(code: string): Promise<PublicBooking | null> {
  if (!isBookingCode(code)) return null;
  const { data } = await rawServiceClient()
    .from("bookings")
    .select("id, tenant_id, code, kind, customer_name, booking_date, start_time, end_time, pax, status, order_note, ordered_at, booking_items(product_id, variant_id, qty)")
    .eq("code", code.toUpperCase())
    .maybeSingle();
  if (!data) return null;
  const b = data as unknown as {
    id: string; tenant_id: string; code: string; kind: "reservation" | "event"; customer_name: string; booking_date: string;
    start_time: string; end_time: string; pax: number; status: BookingStatus; order_note: string | null; ordered_at: string | null;
    booking_items: { product_id: string; variant_id: string | null; qty: number }[];
  };
  return {
    id: b.id,
    tenantId: b.tenant_id,
    code: b.code,
    kind: b.kind,
    firstName: b.customer_name.trim().split(/\s+/)[0] ?? "",
    booking_date: b.booking_date,
    start_time: b.start_time,
    end_time: b.end_time,
    pax: b.pax,
    status: b.status,
    order_note: b.order_note,
    ordered_at: b.ordered_at,
    open: (b.status === "new" || b.status === "confirmed") && b.booking_date >= todayJakarta(),
    items: b.booking_items.map((i) => ({ ...i, qty: Number(i.qty) })),
  };
}

/** The customer saves their pre-order through the link (no sign-in; the code is the key). */
export async function submitBookingOrder(code: string, input: { lines: unknown; note?: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const booking = await getPublicBooking(code);
  if (!booking) return { ok: false, error: "This booking link isn't valid." };
  if (!booking.open) return { ok: false, error: "This booking can't be changed any more. Please contact us." };
  const db = tenantAdminFor(booking.tenantId);
  const priced = await priceLines(db, input.lines);
  if (!priced.ok) return priced;
  const note = String(input.note ?? "").trim().slice(0, 1000) || null;
  const { error: delErr } = await db.from("booking_items").delete().eq("booking_id", booking.id);
  if (delErr) return { ok: false, error: "Couldn't save. Please try again." };
  if (priced.lines.length) {
    const { error } = await db.from("booking_items").insert(priced.lines.map((l) => ({ ...l, booking_id: booking.id, tenant_id: booking.tenantId })));
    if (error) return { ok: false, error: "Couldn't save. Please try again." };
  }
  await db.from("bookings").update({ ordered_at: new Date().toISOString(), order_note: note }).eq("id", booking.id);
  revalidatePath(`/bookings/${booking.id}`);
  return { ok: true };
}

// ─── Settings ─────────────────────────────────────────────────────────────────

/** How many guests reservations may seat at once (null: no limit, no warning). */
export async function getBookingCapacity(): Promise<number | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("business_settings").select("booking_capacity").eq("id", 1).maybeSingle();
  return (data as { booking_capacity?: number | null } | null)?.booking_capacity ?? null;
}

export async function setBookingCapacity(raw: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Only admins can change booking settings" };
  const text = raw.trim();
  const capacity = text === "" ? null : Number(text);
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000)) return { ok: false, error: "Enter a whole number of guests, or leave it empty" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .update({ booking_capacity: capacity, updated_by: profile.id, updated_at: new Date().toISOString() })
    .eq("id", 1)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Couldn't save" };
  revalidatePath("/settings/bookings");
  revalidatePath("/bookings", "layout");
  return { ok: true };
}
