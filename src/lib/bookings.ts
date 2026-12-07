/**
 * Bookings: pure helpers shared by the back office and the customer's link.
 *
 *   estimate      what the pre-order comes to (subtotal, service charge, tax)
 *   bookingClashes which other bookings it runs into, and why
 */

export type BookingKind = "reservation" | "event";
export type BookingStatus = "new" | "confirmed" | "completed" | "cancelled";

export const BOOKING_KINDS: { value: BookingKind; label: string; help: string }[] = [
  { value: "reservation", label: "Reservation", help: "A table or a group. Others can book the same hours while there's room." },
  { value: "event", label: "Private event", help: "Takes the whole place for its hours. Nothing else can be booked then." },
];

export const BOOKING_STATUS: Record<BookingStatus, { label: string; color: "information" | "completed" | "warning" | "critical" | "announcement" }> = {
  new: { label: "New", color: "information" },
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
  const live = others.filter((o) => o.id !== b.id && o.booking_date === b.booking_date && (o.status === "new" || o.status === "confirmed"));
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
