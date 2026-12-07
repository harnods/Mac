/**
 * Bookings: pure helpers shared by the back office and the customer's link.
 *
 *   estimate      what the pre-order comes to (subtotal, service charge, tax)
 *   bookingClashes which other bookings it runs into, and why
 *   splitPay      who pays a guest's order: the organizer, the guest, or both
 *   dpDue / dpState the down payment asked for, and where it stands
 */

export type BookingKind = "reservation" | "event";
export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

export const BOOKING_KINDS: { value: BookingKind; label: string; help: string }[] = [
  { value: "reservation", label: "Reservation", help: "A table or a group. Others can book the same hours while there's room." },
  { value: "event", label: "Private event", help: "Takes the whole place for its hours. Nothing else can be booked then." },
];

export const BOOKING_STATUS: Record<BookingStatus, { label: string; color: "information" | "completed" | "warning" | "critical" | "announcement" }> = {
  pending: { label: "Pending confirmation", color: "warning" },
  confirmed: { label: "Confirmed", color: "completed" },
  completed: { label: "Completed", color: "announcement" },
  cancelled: { label: "Cancelled", color: "critical" },
};

export const kindLabel = (k: BookingKind) => BOOKING_KINDS.find((x) => x.value === k)?.label ?? k;

// The same restaurant charges as a sales entry: service charge on the subtotal,
// PB1 tax on subtotal + service charge.
export const SERVICE_CHARGE_RATE = 0.05;
export const TAX_RATE = 0.1;

export type EstimateLine = { qty: number; unitPrice: number };

/** The pre-order's estimate: subtotal, 5% service charge, 10% PB1 tax, total (rounded to the rupiah). */
export function estimate(lines: EstimateLine[]) {
  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const serviceCharge = Math.round(subtotal * SERVICE_CHARGE_RATE);
  const tax = Math.round((subtotal + serviceCharge) * TAX_RATE);
  return { subtotal, serviceCharge, tax, total: subtotal + serviceCharge + tax };
}

/**
 * Who pays: each guest their own (guest), the organizer everything
 * (organizer), or the organizer up to a budget per guest, service charge and
 * tax included, and the guest the rest (budget). Budgets are per guest: what
 * one leaves unspent doesn't cover another.
 */
export type PayMode = "guest" | "organizer" | "budget";
export type PaySettings = { mode: PayMode; budget: number | null; hardLimit: boolean };

export const PAY_MODES: { value: PayMode; label: string; help: string }[] = [
  { value: "guest", label: "Each guest pays", help: "Everyone pays for their own order." },
  { value: "organizer", label: "Organizer pays everything", help: "The organizer pays for every guest's order." },
  { value: "budget", label: "Organizer covers up to a budget", help: "The organizer pays up to a budget per guest; above it, the guest pays the rest." },
];

/** A guest's order total (service and tax included) split between the organizer and the guest. */
export function splitPay(total: number, pay: PaySettings): { organizer: number; guest: number } {
  const organizer = pay.mode === "organizer" ? total : pay.mode === "budget" ? Math.min(total, Math.max(pay.budget ?? 0, 0)) : 0;
  return { organizer, guest: total - organizer };
}

/** True when a guest's order goes past a budget guests may not go over. */
export const overBudget = (total: number, pay: PaySettings) => pay.mode === "budget" && pay.hardLimit && total > (pay.budget ?? 0);

/** "Organizer covers up to Rp50.000 per guest" and the like, for the guests and the back office. */
export function payLine(pay: PaySettings, rp: (n: number) => string): string {
  if (pay.mode === "organizer") return "The organizer pays for everyone's order.";
  if (pay.mode === "budget") {
    const base = `The organizer covers up to ${rp(pay.budget ?? 0)} per guest, service charge and tax included.`;
    return pay.hardLimit ? `${base} Orders can't go over it.` : `${base} Anything above that, the guest pays.`;
  }
  return "Each guest pays for their own order.";
}

/**
 * Down payment: none, a fixed amount, or a percent of the estimate (service
 * and tax included; it grows as guests order). Payments are recorded by the
 * back office. A cancelled booking keeps its DP unless marked refunded.
 */
export type DpMode = "none" | "fixed" | "percent";
export type DpState = "none" | "awaiting" | "partial" | "paid" | "overdue";

export const DP_MODES: { value: DpMode; label: string; help: string }[] = [
  { value: "none", label: "No down payment", help: "Nothing to pay before the day." },
  { value: "fixed", label: "Fixed amount", help: "A set amount to pay before the day." },
  { value: "percent", label: "Percent of the estimate", help: "A share of what's ordered, service charge and tax included." },
];

export const DP_STATE: Record<Exclude<DpState, "none">, { label: string; color: "information" | "completed" | "warning" | "critical" | "announcement" }> = {
  awaiting: { label: "Awaiting DP", color: "warning" },
  partial: { label: "DP partly paid", color: "information" },
  paid: { label: "DP paid", color: "completed" },
  overdue: { label: "DP overdue", color: "critical" },
};

/** The down payment asked for, in rupiah (a percent of the estimate's total, rounded up to the rupiah). */
export function dpDue(mode: DpMode, value: number | null, estimateTotal: number): number {
  if (mode === "fixed") return Math.max(value ?? 0, 0);
  if (mode === "percent") return Math.ceil((estimateTotal * Math.max(value ?? 0, 0)) / 100);
  return 0;
}

/** Where the down payment stands: paid in full, part paid, still awaited, or past its due date. */
export function dpState(mode: DpMode, due: number, paid: number, dueDate: string | null, today: string): DpState {
  if (mode === "none") return "none";
  if (paid > 0 && paid >= due) return "paid";
  if (paid > 0) return "partial";
  if (dueDate && dueDate < today) return "overdue";
  return "awaiting";
}

export const PAYMENT_METHODS = [
  { value: "transfer", label: "Transfer" },
  { value: "cash", label: "Cash" },
  { value: "qris", label: "QRIS" },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

export type ClashBooking = {
  id: string;
  number: number;
  kind: BookingKind;
  title?: string;
  customer_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: number;
  status: BookingStatus;
};

/** "12:00:00" → minutes since midnight. */
const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

/** "12:00:00" → "12:00". */
export const shortTime = (t: string) => t.slice(0, 5);

/**
 * Why a booking clashes with the others that day (cancelled and completed
 * ones don't count): a private event can't share any of its hours, and
 * reservations together can't seat more than `capacity` at once.
 */
export function bookingClashes(b: Omit<ClashBooking, "id" | "number" | "status"> & { id?: string }, others: ClashBooking[], capacity: number | null): string[] {
  const live = others.filter((o) => o.id !== b.id && o.booking_date === b.booking_date && (o.status === "pending" || o.status === "confirmed"));
  const start = minutes(b.start_time);
  const end = minutes(b.end_time);
  const overlapping = live.filter((o) => minutes(o.start_time) < end && minutes(o.end_time) > start);
  const out: string[] = [];
  const label = (o: ClashBooking) => `#${o.number} ${o.title || o.customer_name} (${shortTime(o.start_time)}–${shortTime(o.end_time)})`;
  if (b.kind === "event") {
    for (const o of overlapping) out.push(`Overlaps ${o.kind === "event" ? "private event" : "reservation"} ${label(o)}.`);
    return out;
  }
  for (const o of overlapping.filter((x) => x.kind === "event")) out.push(`Overlaps private event ${label(o)}.`);
  if (capacity) {
    // The busiest moment: guests seated at each start time inside this booking.
    const reservations = overlapping.filter((x) => x.kind === "reservation");
    const moments = [start, ...reservations.map((o) => minutes(o.start_time)).filter((m) => m > start && m < end)];
    let peak = 0;
    let at = start;
    for (const m of moments) {
      const seated = b.pax + reservations.filter((o) => minutes(o.start_time) <= m && minutes(o.end_time) > m).reduce((s, o) => s + o.pax, 0);
      if (seated > peak) { peak = seated; at = m; }
    }
    if (peak > capacity) {
      const hh = String(Math.floor(at / 60)).padStart(2, "0");
      const mm = String(at % 60).padStart(2, "0");
      out.push(`${peak} guests at ${hh}:${mm}, over the capacity of ${capacity}.`);
    }
  }
  return out;
}

/** The public link's code: 4 characters from the alphabet the database uses. */
export const isBookingCode = (code: string) => /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{4}$/.test(code.toUpperCase());
