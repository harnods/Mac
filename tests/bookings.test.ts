import { describe, expect, it } from "vitest";
import { bookingClashes, dpDue, dpState, estimate, isBookingCode, overBudget, splitPay, type ClashBooking } from "@/lib/bookings";

const at = (o: Partial<ClashBooking>): ClashBooking => ({
  id: o.id ?? "x",
  number: o.number ?? 10001,
  kind: o.kind ?? "reservation",
  customer_name: o.customer_name ?? "Ani",
  booking_date: o.booking_date ?? "2026-12-20",
  start_time: o.start_time ?? "12:00:00",
  end_time: o.end_time ?? "14:00:00",
  pax: o.pax ?? 10,
  status: o.status ?? "confirmed",
});

describe("bookings", () => {
  it("works out the down payment and where it stands", () => {
    expect(dpDue("none", 500000, 2000000)).toBe(0);
    expect(dpDue("fixed", 500000, 2000000)).toBe(500000);
    expect(dpDue("percent", 30, 177870)).toBe(53361);
    expect(dpState("none", 0, 0, null, "2026-12-07")).toBe("none");
    expect(dpState("fixed", 500000, 0, "2026-12-10", "2026-12-07")).toBe("awaiting");
    expect(dpState("fixed", 500000, 0, "2026-12-05", "2026-12-07")).toBe("overdue");
    expect(dpState("fixed", 500000, 200000, "2026-12-05", "2026-12-07")).toBe("partial");
    expect(dpState("fixed", 500000, 500000, null, "2026-12-07")).toBe("paid");
    expect(dpState("percent", 0, 0, null, "2026-12-07")).toBe("awaiting");
  });

  it("splits a guest's order between the organizer and the guest", () => {
    expect(splitPay(71610, { mode: "guest", budget: null, hardLimit: false })).toEqual({ organizer: 0, guest: 71610 });
    expect(splitPay(71610, { mode: "organizer", budget: null, hardLimit: false })).toEqual({ organizer: 71610, guest: 0 });
    expect(splitPay(71610, { mode: "budget", budget: 50000, hardLimit: false })).toEqual({ organizer: 50000, guest: 21610 });
    expect(splitPay(30000, { mode: "budget", budget: 50000, hardLimit: false })).toEqual({ organizer: 30000, guest: 0 });
    expect(overBudget(71610, { mode: "budget", budget: 50000, hardLimit: true })).toBe(true);
    expect(overBudget(71610, { mode: "budget", budget: 50000, hardLimit: false })).toBe(false);
    expect(overBudget(50000, { mode: "budget", budget: 50000, hardLimit: true })).toBe(false);
  });

  it("estimates with 5% service charge and 10% tax", () => {
    expect(estimate([{ qty: 2, unitPrice: 65000 }, { qty: 1, unitPrice: 24000 }])).toEqual({ subtotal: 154000, serviceCharge: 7700, tax: 16170, total: 177870 });
    expect(estimate([]).total).toBe(0);
  });

  it("a private event clashes with anything at its hours", () => {
    const b = { kind: "event" as const, customer_name: "Budi", booking_date: "2026-12-20", start_time: "13:00", end_time: "16:00", pax: 30 };
    expect(bookingClashes(b, [at({})], null)).toHaveLength(1);
    expect(bookingClashes(b, [at({ start_time: "16:00:00", end_time: "18:00:00" })], null)).toEqual([]);
    expect(bookingClashes(b, [at({ status: "cancelled" })], null)).toEqual([]);
    expect(bookingClashes(b, [at({ booking_date: "2026-12-21" })], null)).toEqual([]);
  });

  it("reservations clash with an event, and past the capacity at the busiest moment", () => {
    const b = { kind: "reservation" as const, customer_name: "Budi", booking_date: "2026-12-20", start_time: "13:00", end_time: "15:00", pax: 15 };
    expect(bookingClashes(b, [at({ kind: "event" })], null)[0]).toMatch(/private event/);
    expect(bookingClashes(b, [at({ pax: 10 })], 30)).toEqual([]);
    expect(bookingClashes(b, [at({ pax: 20 })], 30)[0]).toMatch(/35 guests at 13:00, over the capacity of 30/);
    // Without a capacity, reservations never clash with each other.
    expect(bookingClashes(b, [at({ pax: 200 })], null)).toEqual([]);
    // The booking itself (when edited) doesn't count.
    expect(bookingClashes({ ...b, id: "x" }, [at({ id: "x", pax: 200 })], 30)).toEqual([]);
  });

  it("knows a link code", () => {
    expect(isBookingCode("K7Q2")).toBe(true);
    expect(isBookingCode("k7q2")).toBe(true);
    expect(isBookingCode("K7Q")).toBe(false);
    expect(isBookingCode("KOQ2")).toBe(false); // no O
    expect(isBookingCode("KLQ2")).toBe(false); // no L
  });
});
