import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Button, DetailSection, EmptyState, Page, TableCell, TableRow, Text } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { NoViewState } from "@/components/shared/no-view-state";
import { PagedTable } from "@/components/shared/paged-table";
import { Qty } from "@/components/shared/qty";
import { addDays, todayJakarta } from "@/lib/reports";
import { estimate } from "@/lib/bookings";
import { ingredientNeeds } from "@/lib/booking-needs";
import { getVariantNames } from "@/lib/product-variants-server";
import { formatNum } from "@/lib/units";
import { BookingsTable, type BookingRow } from "@/components/bookings/bookings-table";
import { BookingsCalendar, type CalendarBooking } from "@/components/bookings/bookings-calendar";
import { BookingsListFilter, BookingsTabs, PrepRange, type BookingsViewKey } from "@/components/bookings/bookings-view";

export const dynamic = "force-dynamic";

type Row = Omit<BookingRow, "items" | "estimate"> & { booking_items: { product_id: string; variant_id: string | null; qty: number; unit_price: number }[] };

/**
 * Bookings: the list (upcoming or past), a month calendar so bookings don't
 * clash, and Preparation: what the bookings in a date range need made and
 * which ingredients that takes, beside the stock.
 */
export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; when?: string; month?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "bookings");
  if (!perms.open) {
    return (
      <Page title="Bookings">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const newButton = perms.create ? (
    <Button href="/bookings/new" leftIcon={<Plus size={20} aria-hidden="true" />}>
      New booking
    </Button>
  ) : undefined;
  if (!perms.view) {
    return (
      <Page title="Bookings" actions={newButton}>
        <NoViewState />
      </Page>
    );
  }

  const view: BookingsViewKey = sp.view === "calendar" ? "calendar" : sp.view === "prep" ? "prep" : "list";
  const today = todayJakarta();
  const supabase = await createClient();
  const select = "id, number, kind, customer_name, customer_phone, booking_date, start_time, end_time, pax, status, booking_items(product_id, variant_id, qty, unit_price)";

  let body: React.ReactNode;
  if (view === "calendar") {
    const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : today.slice(0, 7);
    const [yy, mm] = month.split("-").map(Number);
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    const { data } = await supabase
      .from("bookings")
      .select("id, kind, customer_name, booking_date, start_time, end_time, pax, status")
      .gte("booking_date", `${month}-01`)
      .lte("booking_date", `${month}-${String(last).padStart(2, "0")}`);
    body = <BookingsCalendar month={month} today={today} bookings={(data ?? []) as CalendarBooking[]} />;
  } else if (view === "prep") {
    const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : today;
    const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") && sp.to! >= from ? sp.to! : addDays(from, 6);
    const { data } = await supabase
      .from("bookings")
      .select(select)
      .gte("booking_date", from)
      .lte("booking_date", to)
      .in("status", ["new", "confirmed"]);
    const rows = (data ?? []) as unknown as Row[];
    const lines = rows.flatMap((b) => b.booking_items.map((i) => ({ product_id: i.product_id, variant_id: i.variant_id, qty: Number(i.qty) })));
    // What to make: per product and variant, summed over the bookings.
    const made = new Map<string, { product_id: string; variant_id: string | null; qty: number; bookings: Set<string> }>();
    for (const b of rows)
      for (const i of b.booking_items) {
        const k = `${i.product_id}:${i.variant_id ?? ""}`;
        const m = made.get(k) ?? { product_id: i.product_id, variant_id: i.variant_id, qty: 0, bookings: new Set<string>() };
        m.qty += Number(i.qty);
        m.bookings.add(b.id);
        made.set(k, m);
      }
    const ids = [...new Set([...made.values()].map((m) => m.product_id))];
    const [{ data: products }, variantNames, { needs, noRecipe }] = await Promise.all([
      ids.length ? supabase.from("items").select("id, name").in("id", ids) : Promise.resolve({ data: [] }),
      getVariantNames(supabase, [...made.values()].map((m) => m.variant_id ?? "")),
      ingredientNeeds(supabase, lines),
    ]);
    const nameOf = new Map(((products ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
    const makeRows = [...made.values()]
      .map((m) => {
        const product = nameOf.get(m.product_id) ?? "Deleted product";
        const variant = m.variant_id ? variantNames.get(m.variant_id) : null;
        return { ...m, name: variant ? `${product} · ${variant}` : product };
      })
      .sort((a, b) => b.qty - a.qty);
    body = (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
        <Suspense fallback={null}>
          <PrepRange from={from} to={to} />
        </Suspense>
        <Text style={{ color: "var(--mp-colors-text-secondary)" }}>
          {rows.length} booking{rows.length === 1 ? "" : "s"} (new and confirmed), {rows.reduce((s, b) => s + b.pax, 0)} guests.
        </Text>
        {makeRows.length === 0 ? (
          <EmptyState inline title="Nothing pre-ordered" description="No new or confirmed booking in this range has a pre-order yet." />
        ) : (
          <>
            <DetailSection title="To make">
              <PagedTable
                packed
                columns={[
                  { label: "Product", sort: "text" },
                  { label: "Qty", align: "right", sort: "number" },
                  { label: "Bookings", align: "right", sort: "number" },
                ]}
                rows={makeRows.map((m) => ({
                  key: `${m.product_id}:${m.variant_id ?? ""}`,
                  sort: [m.name, m.qty, m.bookings.size],
                  node: (
                    <TableRow key={`${m.product_id}:${m.variant_id ?? ""}`}>
                      <TableCell>{m.name}</TableCell>
                      <TableCell align="right">{formatNum(m.qty)}</TableCell>
                      <TableCell align="right">{m.bookings.size}</TableCell>
                    </TableRow>
                  ),
                }))}
              />
            </DetailSection>
            <DetailSection title="Ingredients needed">
              {needs.length === 0 ? (
                <Text style={{ color: "var(--mp-colors-text-secondary)" }}>None of these products has a recipe yet.</Text>
              ) : (
                <PagedTable
                  columns={[
                    { label: "Item", sort: "text" },
                    { label: "Needed", align: "right", sort: "number" },
                    { label: "In stock", align: "right", sort: "number" },
                    { label: "Short", align: "right", sort: "number" },
                    { label: "Unit", className: "pxl-datatable__unit" },
                  ]}
                  rows={needs.map((n) => {
                    const short = Math.max(n.needed - n.onHand, 0);
                    return {
                      key: n.id,
                      sort: [n.name, n.needed, n.onHand, short || null, null],
                      node: (
                        <TableRow key={n.id}>
                          <TableCell>
                            {n.name}
                            {n.type === "prep_item" && <span className="pxl-datatable__sub" style={{ display: "block" }}>Prep item</span>}
                          </TableCell>
                          <TableCell align="right" className="pxl-datatable__td--nowrap"><Qty value={n.needed} unit={n.unit} bare /></TableCell>
                          <TableCell align="right" className="pxl-datatable__td--nowrap"><Qty value={n.onHand} unit={n.unit} bare /></TableCell>
                          <TableCell align="right" className="pxl-datatable__td--nowrap">
                            {short > 0 ? (
                              <Text as="span" style={{ color: "var(--mp-colors-text-danger)" }}>
                                <Qty value={short} unit={n.unit} bare />
                              </Text>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{n.unit}</TableCell>
                        </TableRow>
                      ),
                    };
                  })}
                />
              )}
              {noRecipe.length > 0 && (
                <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
                  No recipe yet, so not counted: {noRecipe.join(", ")}.
                </Text>
              )}
            </DetailSection>
          </>
        )}
      </div>
    );
  } else {
    const when = sp.when === "past" ? "past" : "upcoming";
    let q = supabase.from("bookings").select(select);
    q = when === "past" ? q.lt("booking_date", today) : q.gte("booking_date", today);
    const { data } = await q.order("booking_date", { ascending: when === "upcoming" }).order("start_time").limit(1000);
    const rows: BookingRow[] = ((data ?? []) as unknown as Row[]).map(({ booking_items, ...b }) => ({
      ...b,
      items: booking_items.reduce((s, i) => s + Number(i.qty), 0),
      estimate: estimate(booking_items.map((i) => ({ qty: Number(i.qty), unitPrice: Number(i.unit_price) }))).total,
    }));
    body = (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        <Suspense fallback={null}>
          <BookingsListFilter when={when} />
        </Suspense>
        {rows.length === 0 ? (
          <EmptyState
            inline
            title={when === "past" ? "No past bookings" : "No upcoming bookings"}
            description={when === "past" ? "Bookings before today show here." : "When a customer calls to book, add it here and send them the link to pre-order."}
          />
        ) : (
          <BookingsTable rows={rows} />
        )}
      </div>
    );
  }

  return (
    <Page title="Bookings" actions={newButton}>
      <BookingsTabs view={view} />
      {body}
    </Page>
  );
}
