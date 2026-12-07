import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/reports";
import { EmptyState, FilterBar, Page, UrlFilterSelect, UrlSearchInput } from "@/pixel";
import { BOOKING_KINDS, BOOKING_STATUS, estimate, type BookingStatus } from "@/lib/bookings";
import { BookingsTable, type BookingRow } from "@/components/bookings/bookings-table";
import { bookingsAccess } from "@/components/bookings/bookings-access";
import { BookingsWhenTabs } from "@/components/bookings/bookings-view";

export const dynamic = "force-dynamic";

type Row = Omit<BookingRow, "items" | "estimate"> & { booking_items: { product_id: string; variant_id: string | null; qty: number; unit_price: number }[] };

/** Bookings, upcoming (today on) or past, in tabs. The calendar and preparation are their own pages. */
export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ when?: string; q?: string; status?: string; type?: string }> }) {
  const sp = await searchParams;
  const access = await bookingsAccess("Bookings");
  if (access.blocked) return access.blocked;
  const today = todayJakarta();
  const supabase = await createClient();
  const select = "id, number, title, kind, customer_name, customer_phone, booking_date, start_time, end_time, pax, status, booking_items(product_id, variant_id, qty, unit_price)";
  const when = sp.when === "past" ? "past" : "upcoming";
  let q = supabase.from("bookings").select(select);
  q = when === "past" ? q.lt("booking_date", today) : q.gte("booking_date", today);
  if (sp.status && sp.status in BOOKING_STATUS) q = q.eq("status", sp.status);
  if (sp.type && BOOKING_KINDS.some((k) => k.value === sp.type)) q = q.eq("kind", sp.type);
  // Search the title, the customer, their number and the link code (commas and brackets would break the filter).
  const term = (sp.q ?? "").trim().replace(/[,()%*\\]/g, " ").slice(0, 80);
  if (term) q = q.or(["title", "customer_name", "customer_phone", "code"].map((c) => `${c}.ilike.%${term}%`).join(","));
  const filtered = !!(term || sp.status || sp.type);
  const { data } = await q.order("booking_date", { ascending: when === "upcoming" }).order("start_time").limit(1000);
  const rows: BookingRow[] = ((data ?? []) as unknown as Row[]).map(({ booking_items, ...b }) => ({
    ...b,
    items: booking_items.reduce((s, i) => s + Number(i.qty), 0),
    estimate: estimate(booking_items.map((i) => ({ qty: Number(i.qty), unitPrice: Number(i.unit_price) }))).total,
  }));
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
                <UrlFilterSelect param="type" placeholder="All types" options={BOOKING_KINDS.map((k) => ({ value: k.value, label: k.label }))} />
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
