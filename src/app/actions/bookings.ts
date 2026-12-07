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
import { bookingClashes, estimate, isBookingCode, overBudget, type BookingStatus, type ClashBooking, type DpMode, type PaySettings } from "@/lib/bookings";

type Result = { ok: true; id: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Enter a time");
const bookingSchema = z
  .object({
    kind: z.enum(["reservation", "event"]),
    title: z.string().trim().min(1, "Enter a title").max(120),
    customer_name: z.string().trim().min(1, "Enter the customer's name").max(120),
    customer_phone: z.string().trim().max(40).default(""),
    booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
    start_time: time,
    end_time: time,
    pax: z.coerce.number().int("Enter whole guests").min(1, "At least 1 guest").max(10000),
    notes: z.string().trim().max(2000).default(""),
    pay_mode: z.enum(["guest", "organizer", "budget"]).default("guest"),
    budget_per_guest: z.union([z.literal(""), z.coerce.number().positive("Enter a budget above 0").max(100000000)]).nullish(),
    budget_hard_limit: z.boolean().default(false),
    dp_mode: z.enum(["none", "fixed", "percent"]).default("none"),
    dp_value: z.union([z.literal(""), z.coerce.number().positive("Enter an amount above 0").max(100000000)]).nullish(),
    dp_due_date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).nullish(),
  })
  .refine((v) => v.end_time > v.start_time, { path: ["end_time"], message: "Ends after it starts" })
  .refine((v) => v.pay_mode !== "budget" || (typeof v.budget_per_guest === "number" && v.budget_per_guest > 0), {
    path: ["budget_per_guest"],
    message: "Enter the budget per guest",
  })
  .refine((v) => v.dp_mode === "none" || (typeof v.dp_value === "number" && v.dp_value > 0), {
    path: ["dp_value"],
    message: "Enter the down payment",
  })
  .refine((v) => v.dp_mode !== "percent" || (typeof v.dp_value === "number" && v.dp_value <= 100), {
    path: ["dp_value"],
    message: "At most 100%",
  });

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
      .select("id, number, title, kind, customer_name, booking_date, start_time, end_time, pax, status")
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
  const budget = v.pay_mode === "budget" && typeof v.budget_per_guest === "number" ? v.budget_per_guest : null;
  const dp = v.dp_mode !== "none" && typeof v.dp_value === "number" ? v.dp_value : null;
  const row = { ...v, dp_value: dp, dp_due_date: v.dp_mode !== "none" && v.dp_due_date ? v.dp_due_date : null, budget_per_guest: budget, budget_hard_limit: v.pay_mode === "budget" && v.budget_hard_limit, notes: v.notes || null, updated_by: profile.id, updated_at: new Date().toISOString() };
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
  if (!["pending", "confirmed", "completed", "cancelled"].includes(status)) return { ok: false, error: "Unknown status" };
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
  const { data: proofs } = await supabase.from("booking_payments").select("proof_path").eq("booking_id", id).not("proof_path", "is", null);
  const { data, error } = await supabase.from("bookings").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Booking not found" };
  // Its payments go with it (cascade); their transfer proofs too.
  const paths = ((proofs ?? []) as { proof_path: string }[]).map((p) => p.proof_path);
  if (paths.length) await rawServiceClient().storage.from("booking-payments").remove(paths);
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

const guestSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(80),
  note: z.string().trim().max(1000).default(""),
});

type PricedLine = { product_id: string; variant_id: string | null; qty: number; unit_price: number };

/**
 * Write one guest's order: a new one (orderId null), or replace an existing
 * one's name, note and lines. No lines removes the order.
 */
async function writeOrder(
  db: SupabaseClient,
  bookingId: string,
  orderId: string | null,
  guest: { name: string; note: string },
  lines: PricedLine[],
): Promise<{ ok: true; id: string | null; token: string | null } | { ok: false; error: string }> {
  if (orderId && !lines.length) {
    const { error } = await db.from("booking_orders").delete().eq("id", orderId).eq("booking_id", bookingId);
    return error ? { ok: false, error: error.message } : { ok: true, id: null, token: null };
  }
  if (!lines.length) return { ok: false, error: "Pick at least one item." };
  const row = { guest_name: guest.name, note: guest.note || null, updated_at: new Date().toISOString() };
  let id = orderId;
  let token: string;
  if (id) {
    const { data, error } = await db.from("booking_orders").update(row).eq("id", id).eq("booking_id", bookingId).select("id, edit_token");
    if (error) return { ok: false, error: error.message };
    if (!data?.length) return { ok: false, error: "This order isn't there any more. Refresh and try again." };
    token = data[0].edit_token as string;
    const { error: delErr } = await db.from("booking_items").delete().eq("order_id", id);
    if (delErr) return { ok: false, error: delErr.message };
  } else {
    const { data, error } = await db.from("booking_orders").insert({ ...row, booking_id: bookingId }).select("id, edit_token").single();
    if (error || !data) return { ok: false, error: error?.message ?? "Couldn't save the order" };
    id = data.id as string;
    token = data.edit_token as string;
  }
  const { error } = await db.from("booking_items").insert(lines.map((l) => ({ ...l, booking_id: bookingId, order_id: id })));
  if (error) return { ok: false, error: error.message };
  return { ok: true, id, token };
}

/** Add a guest's order (orderId null) or change one, from the back office (for a guest who ordered by phone). */
export async function saveGuestOrder(
  bookingId: string,
  orderId: string | null,
  input: { name: string; note?: string; lines: unknown },
): Promise<{ ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> }> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) return { ok: false, error: "No permission" };
  const guest = guestSchema.safeParse(input);
  if (!guest.success) return { ok: false, error: "Check the highlighted fields", fieldErrors: fieldErrors(guest.error) };
  const supabase = await createClient();
  const priced = await priceLines(supabase, input.lines);
  if (!priced.ok) return priced;
  const r = await writeOrder(supabase, bookingId, orderId, guest.data, priced.lines);
  if (!r.ok) return r;
  await supabase.from("bookings").update({ updated_by: profile.id, updated_at: new Date().toISOString() }).eq("id", bookingId);
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

/** Remove one guest's order from the back office. */
export async function deleteGuestOrder(bookingId: string, orderId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("booking_orders").delete().eq("id", orderId).eq("booking_id", bookingId).select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Order not found" };
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

export type PublicGuestOrder = {
  id: string;
  guest_name: string;
  note: string | null;
  items: { product_id: string; variant_id: string | null; qty: number; unit_price: number }[];
};

export type PublicBooking = {
  id: string;
  tenantId: string;
  code: string;
  title: string;
  kind: "reservation" | "event";
  firstName: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: number;
  status: BookingStatus;
  open: boolean;
  pay: PaySettings;
  /** The down payment asked for (mode none: none), what's been paid, and where to transfer it. */
  dp: { mode: DpMode; value: number | null; dueDate: string | null; paid: number; bank: { name: string; account: string; holder: string } | null };
  /** Everyone's orders so far (never their edit tokens), oldest first. */
  orders: PublicGuestOrder[];
};

/**
 * The booking behind a link code, for the guests' page. Only the booker's
 * first name is shown (the code is short, so it gives little away). Ordering
 * stays open while the booking is pending or confirmed and its day hasn't passed.
 */
export async function getPublicBooking(code: string): Promise<PublicBooking | null> {
  if (!isBookingCode(code)) return null;
  const { data } = await rawServiceClient()
    .from("bookings")
    .select(
      "id, tenant_id, code, title, kind, customer_name, booking_date, start_time, end_time, pax, status, pay_mode, budget_per_guest, budget_hard_limit, dp_mode, dp_value, dp_due_date, booking_payments(amount), booking_orders(id, guest_name, note, created_at, booking_items(product_id, variant_id, qty, unit_price))",
    )
    .eq("code", code.toUpperCase())
    .maybeSingle();
  if (!data) return null;
  const b = data as unknown as {
    id: string; tenant_id: string; code: string; title: string; kind: "reservation" | "event"; customer_name: string; booking_date: string;
    start_time: string; end_time: string; pax: number; status: BookingStatus;
    pay_mode: PaySettings["mode"]; budget_per_guest: number | null; budget_hard_limit: boolean;
    dp_mode: DpMode; dp_value: number | null; dp_due_date: string | null; booking_payments: { amount: number }[];
    booking_orders: { id: string; guest_name: string; note: string | null; created_at: string; booking_items: { product_id: string; variant_id: string | null; qty: number; unit_price: number }[] }[];
  };
  let bank: { name: string; account: string; holder: string } | null = null;
  if (b.dp_mode !== "none") {
    const { data: s } = await tenantAdminFor(b.tenant_id).from("business_settings").select("booking_bank_name, booking_bank_account, booking_bank_holder").eq("id", 1).maybeSingle();
    const st = (s ?? {}) as { booking_bank_name?: string | null; booking_bank_account?: string | null; booking_bank_holder?: string | null };
    if (st.booking_bank_account) bank = { name: st.booking_bank_name ?? "", account: st.booking_bank_account, holder: st.booking_bank_holder ?? "" };
  }
  return {
    id: b.id,
    tenantId: b.tenant_id,
    code: b.code,
    title: b.title,
    kind: b.kind,
    firstName: b.customer_name.trim().split(/\s+/)[0] ?? "",
    booking_date: b.booking_date,
    start_time: b.start_time,
    end_time: b.end_time,
    pax: b.pax,
    status: b.status,
    open: (b.status === "pending" || b.status === "confirmed") && b.booking_date >= todayJakarta(),
    dp: {
      mode: b.dp_mode,
      value: b.dp_value == null ? null : Number(b.dp_value),
      dueDate: b.dp_due_date,
      paid: b.booking_payments.reduce((s, p) => s + Number(p.amount), 0),
      bank,
    },
    pay: { mode: b.pay_mode, budget: b.budget_per_guest == null ? null : Number(b.budget_per_guest), hardLimit: b.budget_hard_limit },
    orders: [...b.booking_orders]
      .sort((x, y) => x.created_at.localeCompare(y.created_at))
      .map((o) => ({
        id: o.id,
        guest_name: o.guest_name,
        note: o.note,
        items: o.booking_items.map((i) => ({ ...i, qty: Number(i.qty), unit_price: Number(i.unit_price) })),
      })),
  };
}

/** Most orders one link takes, so a leaked link can't flood the kitchen's list. */
const MAX_ORDERS_PER_BOOKING = 100;

/**
 * A guest adds their order through the link (no sign-in; the code is the key),
 * or changes the one they saved before (orderId plus the token their phone
 * kept). No lines removes their order.
 */
export async function submitGuestOrder(
  code: string,
  input: { orderId?: string | null; token?: string | null; name: string; note?: string; lines: unknown },
): Promise<{ ok: true; id: string | null; token: string | null } | { ok: false; error: string }> {
  const booking = await getPublicBooking(code);
  if (!booking) return { ok: false, error: "This booking link isn't valid." };
  if (!booking.open) return { ok: false, error: "Orders for this booking are closed. Please contact us." };
  const guest = guestSchema.safeParse(input);
  if (!guest.success) return { ok: false, error: guest.error.issues[0]?.message ?? "Enter your name" };
  const db = tenantAdminFor(booking.tenantId);
  const orderId = input.orderId || null;
  if (orderId) {
    const { data: own } = await db.from("booking_orders").select("edit_token").eq("id", orderId).eq("booking_id", booking.id).maybeSingle();
    if (!own) return { ok: false, error: "This order isn't there any more. Refresh and try again." };
    if (!input.token || (own as { edit_token: string }).edit_token !== input.token) return { ok: false, error: "You can only change an order saved on this phone." };
  } else if (booking.orders.length >= MAX_ORDERS_PER_BOOKING) {
    return { ok: false, error: "This booking has too many orders. Please contact us." };
  }
  const priced = await priceLines(db, input.lines);
  if (!priced.ok) return priced;
  if (overBudget(estimate(priced.lines.map((l) => ({ qty: l.qty, unitPrice: l.unit_price }))).total, booking.pay)) {
    return { ok: false, error: "This order is over the budget per guest. Take something out and try again." };
  }
  const r = await writeOrder(db, booking.id, orderId, guest.data, priced.lines);
  if (!r.ok) return { ok: false, error: "Couldn't save. Please try again." };
  revalidatePath(`/bookings/${booking.id}`);
  revalidatePath(`/b/${booking.code}`);
  return r;
}

// ─── Down payments ────────────────────────────────────────────────────────────

const PROOF_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };

/** Record a down payment the back office received (with a photo of the transfer, if there is one). */
export async function recordBookingPayment(bookingId: string, form: FormData): Promise<{ ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> }> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) return { ok: false, error: "No permission" };
  const parsed = z
    .object({
      paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
      amount: z.coerce.number().positive("Enter an amount above 0").max(1000000000),
      method: z.enum(["transfer", "cash", "qris"]),
      note: z.string().trim().max(500).default(""),
    })
    .safeParse({ paid_on: form.get("paid_on"), amount: form.get("amount"), method: form.get("method"), note: form.get("note") ?? "" });
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields", fieldErrors: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { data: booking } = await supabase.from("bookings").select("id, tenant_id").eq("id", bookingId).maybeSingle();
  if (!booking) return { ok: false, error: "Booking not found" };

  let proof_path: string | null = null;
  const file = form.get("proof");
  if (file instanceof File && file.size > 0) {
    const ext = PROOF_TYPES[file.type];
    if (!ext) return { ok: false, error: "The proof must be a photo (JPG, PNG, WebP, HEIC) or a PDF", fieldErrors: { proof: "Choose a photo or a PDF" } };
    if (file.size > 3.5 * 1024 * 1024) return { ok: false, error: "The proof must be 3.5 MB or smaller", fieldErrors: { proof: "3.5 MB at most" } };
    proof_path = `${booking.tenant_id}/${bookingId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await rawServiceClient().storage.from("booking-payments").upload(proof_path, file, { contentType: file.type });
    if (error) return { ok: false, error: "Couldn't upload the proof. Try again." };
  }
  const v = parsed.data;
  const { error } = await supabase
    .from("booking_payments")
    .insert({ booking_id: bookingId, paid_on: v.paid_on, amount: v.amount, method: v.method, note: v.note || null, proof_path, created_by: profile.id });
  if (error) {
    if (proof_path) await rawServiceClient().storage.from("booking-payments").remove([proof_path]);
    return { ok: false, error: error.message };
  }
  await supabase.from("bookings").update({ updated_by: profile.id, updated_at: new Date().toISOString() }).eq("id", bookingId);
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/bookings");
  return { ok: true };
}

/** Remove a down payment recorded by mistake (and its proof). */
export async function deleteBookingPayment(bookingId: string, paymentId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("booking_payments").delete().eq("id", paymentId).eq("booking_id", bookingId).select("proof_path");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Payment not found" };
  const path = (data[0] as { proof_path: string | null }).proof_path;
  if (path) await rawServiceClient().storage.from("booking-payments").remove([path]);
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/bookings");
  return { ok: true };
}

/** A short-lived link to a payment's proof, for staff who can see the booking. */
export async function getPaymentProofUrl(paymentId: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_READ)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const { data } = await supabase.from("booking_payments").select("proof_path").eq("id", paymentId).maybeSingle();
  const path = (data as { proof_path: string | null } | null)?.proof_path;
  if (!path) return { ok: false, error: "No proof for this payment" };
  const { data: signed, error } = await rawServiceClient().storage.from("booking-payments").createSignedUrl(path, 600);
  if (error || !signed) return { ok: false, error: "Couldn't open the proof" };
  return { ok: true, url: signed.signedUrl };
}

/** A cancelled booking keeps its down payment; mark it refunded when it was given back (or undo that). */
export async function setDpRefunded(bookingId: string, refunded: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) return { ok: false, error: "No permission" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .update({ dp_refunded: refunded, updated_by: profile.id, updated_at: new Date().toISOString() })
    .eq("id", bookingId)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Booking not found" };
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true };
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export type BookingSettings = { capacity: number | null; bankName: string; bankAccount: string; bankHolder: string };

/** Booking settings: the guests reservations may seat at once (null: no limit) and where down payments are transferred. */
export async function getBookingSettings(): Promise<BookingSettings> {
  const supabase = await createClient();
  const { data } = await supabase.from("business_settings").select("booking_capacity, booking_bank_name, booking_bank_account, booking_bank_holder").eq("id", 1).maybeSingle();
  const d = (data ?? {}) as { booking_capacity?: number | null; booking_bank_name?: string | null; booking_bank_account?: string | null; booking_bank_holder?: string | null };
  return { capacity: d.booking_capacity ?? null, bankName: d.booking_bank_name ?? "", bankAccount: d.booking_bank_account ?? "", bankHolder: d.booking_bank_holder ?? "" };
}

export async function setBookingSettings(input: { capacity: string; bankName: string; bankAccount: string; bankHolder: string }): Promise<{ ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> }> {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") return { ok: false, error: "Only admins can change booking settings" };
  const text = input.capacity.trim();
  const capacity = text === "" ? null : Number(text);
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000)) {
    return { ok: false, error: "Check the highlighted fields", fieldErrors: { capacity: "Enter a whole number of guests, or leave it empty" } };
  }
  const clean = (v: string) => v.trim().slice(0, 120) || null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_settings")
    .update({
      booking_capacity: capacity,
      booking_bank_name: clean(input.bankName),
      booking_bank_account: clean(input.bankAccount),
      booking_bank_holder: clean(input.bankHolder),
      updated_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Couldn't save" };
  revalidatePath("/settings/bookings");
  revalidatePath("/bookings", "layout");
  return { ok: true };
}
