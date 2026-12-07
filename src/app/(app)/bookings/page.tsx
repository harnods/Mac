import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/reports";
import { EmptyState, FilterBar, Page, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { BOOKING_STATUS, DP_STATE, dpDue, dpState, estimate, type BookingStatus, type DpMode, type DpState } from "@/lib/bookings";
import { BookingsTable, type BookingRow } from "@/components/bookings/bookings-table";
import { bookingsAccess } from "@/components/bookings/bookings-access";
import { BookingsWhenTabs } from "@/components/bookings/bookings-view";

export const dynamic = "force-dynamic";

type Row = Omit<BookingRow, "items" | "estimate" | "dp"> & {
  dp_mode: DpMode;
  dp_value: number | null;
  dp_due_date: string | null;
  booking_items: { product_id: string; variant_id: string | null; qty: number; unit_price: number }[];
  booking_payments: { amount: number }[];
};

/** Bookings, upcoming (today on) or past, in tabs. The calendar and preparation are their own pages. */
export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ when?: string; q?: string; status?: string; dp?: string }> }) {
  const sp = await searchParams;
  const access = await bookingsAccess("Bookings");
  if (access.blocked) return access.blocked;
  const today = todayJakarta();
  const supabase = await createClient();
  const select = "id, number, title, kind, customer_name, customer_phone, booking_date, start_time, end_time, pax, status, dp_mode, dp_value, dp_due_date, booking_items(product_id, variant_id, qty, unit_price), booking_payments(amount)";
  const when = sp.when === "past" ? "past" : "upcoming";
  let q = supabase.from("bookings").select(select);
  q = when === "past" ? q.lt("booking_date", today) : q.gte("booking_date", today);
  if (sp.status && sp.status in BOOKING_STATUS) q = q.eq("status", sp.status);
  // Search the title, the customer, their number and the link code (commas and brackets would break the filter).
  const term = (sp.q ?? "").trim().replace(/[,()%*\\]/g, " ").slice(0, 80);
  if (term) q = q.or(["title", "customer_name", "customer_phone", "code"].map((c) => `${c}.ilike.%${term}%`).join(","));
  const dpFilter = sp.dp && sp.dp in DP_STATE ? (sp.dp as DpState) : null;
  if (dpFilter) q = q.neq("dp_mode", "none");
  const filtered = !!(term || sp.status || dpFilter);
  const { data } = await q.order("booking_date", { ascending: when === "upcoming" }).order("start_time").limit(1000);
  const rows: BookingRow[] = ((data ?? []) as unknown as Row[])
    .map(({ booking_items, booking_payments, dp_mode, dp_value, dp_due_date, ...b }) => {
      const total = estimate(booking_items.map((i) => ({ qty: Number(i.qty), unitPrice: Number(i.unit_price) }))).total;
      const paid = booking_payments.reduce((s, p) => s + Number(p.amount), 0);
      return {
        ...b,
        items: booking_items.reduce((s, i) => s + Number(i.qty), 0),
        estimate: total,
        dp: dpState(dp_mode, dpDue(dp_mode, dp_value == null ? null : Number(dp_value), total), paid, dp_due_date, today),
      };
    })
    // Where the DP stands is worked out here, so it filters here.
    .filter((r) => !dpFilter || r.dp === dpFilter);
  const body: React.ReactNode =
    rows.length === 0 ? (
      <EmptyState
        inline
        title={filtered ? "No bookings found" : when === "past" ? "No past bookings" : "No upcoming bookings"}
        description={
          filtered
            ? "Try other filters or another search."
            : when === "past"
              ? "Bookings before today show here."
              : "When a customer calls to book, add it here and send them the link so their group can order."
        }
      />
    ) : (
      <BookingsTable rows={rows} />
    );

  return (
    <Page title="Bookings" actions={access.newButton}>
      <BookingsWhenTabs when={when} />
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        <Suspense fallback={null}>
          <FilterBar
            left={
              <>
                <UrlFilterSelect
                  param="status"
                  placeholder="All statuses"
                  options={(Object.keys(BOOKING_STATUS) as BookingStatus[]).map((k) => ({ value: k, label: BOOKING_STATUS[k].label }))}
                />
                <UrlFilterSelect
                  param="dp"
                  placeholder="Down payment"
                  options={(Object.keys(DP_STATE) as (keyof typeof DP_STATE)[]).map((k) => ({ value: k, label: DP_STATE[k].label }))}
                />
              </>
            }
            right={<UrlSearchInput label="Search bookings" />}
          />
        </Suspense>
        {body}
      </div>
    </Page>
  );
}
