import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayJakarta } from "@/lib/reports";
import { DetailSection, EmptyState, Page, TableCell, TableRow, Text } from "@/pixel";
import { PagedTable } from "@/components/shared/paged-table";
import { Qty } from "@/components/shared/qty";
import { ingredientNeeds } from "@/lib/booking-needs";
import { getVariantNames } from "@/lib/product-variants-server";
import { formatNum } from "@/lib/units";
import { bookingsAccess } from "@/components/bookings/bookings-access";
import { PrepRange } from "@/components/bookings/bookings-view";
import { shortTime } from "@/lib/bookings";
import { formatWeekdayFullDate } from "@/lib/format";

export const dynamic = "force-dynamic";

type Row = { id: string; number: number; title: string; booking_date: string; start_time: string; pax: number; booking_items: { product_id: string; variant_id: string | null; qty: number }[] };

/** What the pending and confirmed bookings in a date range need made, and which ingredients that takes beside the stock. */
export default async function BookingsPreparationPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; booking?: string }> }) {
  const sp = await searchParams;
  const access = await bookingsAccess("Preparation");
  if (access.blocked) return access.blocked;
  const today = todayJakarta();
  const supabase = await createClient();
  const select = "id, number, title, booking_date, start_time, pax, booking_items(product_id, variant_id, qty)";
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : today;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") && sp.to! >= from ? sp.to! : addDays(from, 6);
  const { data } = await supabase
    .from("bookings")
    .select(select)
    .gte("booking_date", from)
    .lte("booking_date", to)
    .in("status", ["pending", "confirmed"])
    .order("booking_date")
    .order("start_time");
  const inRange = (data ?? []) as unknown as Row[];
  // One booking (event) at a time, or all of them in the range.
  const picked = inRange.find((b) => b.id === sp.booking);
  const rows = picked ? [picked] : inRange;
  const bookingOptions = inRange.map((b) => ({ value: b.id, label: `${b.title} · ${formatWeekdayFullDate(b.booking_date)} ${shortTime(b.start_time)}` }));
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
  const body: React.ReactNode = (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-8)" }}>
      <Suspense fallback={null}>
        <PrepRange from={from} to={to} today={today} bookings={bookingOptions} />
      </Suspense>
      <Text style={{ color: "var(--mp-colors-text-secondary)" }}>
        {rows.length} booking{rows.length === 1 ? "" : "s"} (pending and confirmed), {rows.reduce((s, b) => s + b.pax, 0)} guests.
      </Text>
      {makeRows.length === 0 ? (
        <EmptyState inline title="Nothing pre-ordered" description="No pending or confirmed booking in this range has a pre-order yet." />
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

  return (
    <Page title="Preparation" actions={access.newButton}>
      {body}
    </Page>
  );
}
