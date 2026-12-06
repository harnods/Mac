import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms } from "@/lib/permissions";
import { Badge, Banner, Button, DetailBody, DetailSection, Page, TableCell, TableRow, Text } from "@/pixel";
import { formatDateTime, formatNo, formatRp, formatWeekdayFullDate, updaterName } from "@/lib/format";
import { formatNum } from "@/lib/units";
import { WhenWho } from "@/components/stock/stock-ui";
import { TotalsList, TransactionSummary } from "@/components/purchasing/transaction-summary";
import { PagedTable } from "@/components/shared/paged-table";
import { Qty } from "@/components/shared/qty";
import { BookingActions } from "@/components/bookings/booking-actions";
import { BookingLink } from "@/components/bookings/booking-link";
import { getVariantNames } from "@/lib/product-variants-server";
import { ingredientNeeds } from "@/lib/booking-needs";
import { BOOKING_STATUS, bookingClashes, estimate, kindLabel, shortTime, type BookingKind, type BookingStatus, type ClashBooking } from "@/lib/bookings";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type Detail = {
  id: string;
  number: number;
  code: string;
  kind: BookingKind;
  customer_name: string;
  customer_phone: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: number;
  notes: string | null;
  status: BookingStatus;
  ordered_at: string | null;
  order_note: string | null;
  created_at: string;
  creator: Updater | null;
  booking_items: { id: string; product_id: string; variant_id: string | null; qty: number; unit_price: number; product: { name: string } | null }[];
};

/** A booking: when and who, its link for the customer, the pre-order with the estimate, and the ingredients it needs. */
export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "bookings");
  if (!perms.view && perms.create) redirect("/bookings");
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, number, code, kind, customer_name, customer_phone, booking_date, start_time, end_time, pax, notes, status, ordered_at, order_note, created_at, creator:profiles!created_by(full_name,email), booking_items(id, product_id, variant_id, qty, unit_price, product:items!product_id(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const b = data as unknown as Detail;

  const lines = b.booking_items.map((i) => ({ product_id: i.product_id, variant_id: i.variant_id, qty: Number(i.qty) }));
  const [variantNames, { needs, noRecipe }, { data: sameDay }, { data: settings }] = await Promise.all([
    getVariantNames(supabase, b.booking_items.map((i) => i.variant_id ?? "")),
    ingredientNeeds(supabase, lines),
    supabase.from("bookings").select("id, number, kind, customer_name, booking_date, start_time, end_time, pax, status").eq("booking_date", b.booking_date),
    supabase.from("business_settings").select("booking_capacity").eq("id", 1).maybeSingle(),
  ]);
  const est = estimate(b.booking_items.map((i) => ({ qty: Number(i.qty), unitPrice: Number(i.unit_price) })));
  const live = b.status === "new" || b.status === "confirmed";
  const clashes = live
    ? bookingClashes(b, (sameDay ?? []) as ClashBooking[], (settings as { booking_capacity?: number | null } | null)?.booking_capacity ?? null)
    : [];
  const muted = { color: "var(--mp-colors-text-secondary)" };
  const when = `${formatWeekdayFullDate(b.booking_date)}, ${shortTime(b.start_time)}–${shortTime(b.end_time)}`;

  return (
    <Page
      title={`Booking ${formatNo(b.number)}`}
      breadcrumb={[{ label: "Bookings", href: "/bookings" }]}
      actions={perms.edit || perms.delete ? <BookingActions id={b.id} status={b.status} canEdit={perms.edit} canDelete={perms.delete} /> : undefined}
    >
      <DetailBody>
        {clashes.length > 0 && (
          <Banner variant="warning" title="This booking clashes">
            {clashes.join(" ")}
          </Banner>
        )}
        <TransactionSummary
          fields={[
            { label: "Date", value: when },
            { label: "Customer", value: b.customer_phone ? `${b.customer_name} · ${b.customer_phone}` : b.customer_name },
            { label: "Type", value: kindLabel(b.kind) },
            { label: "Guests", value: String(b.pax) },
            { label: "Status", value: <Badge color={BOOKING_STATUS[b.status].color}>{BOOKING_STATUS[b.status].label}</Badge> },
            { label: "Created", value: <WhenWho when={formatDateTime(b.created_at)} who={updaterName(b.creator)} /> },
          ]}
          emphasis={{ label: "Estimate", value: b.booking_items.length ? formatRp(est.total) : "—" }}
        />

        {b.status !== "cancelled" && (
          <DetailSection title="Link for the customer">
            <Text style={muted}>Send this link so the customer can pick their menu. They can change it until the day of the booking.</Text>
            <BookingLink code={b.code} phone={b.customer_phone} name={b.customer_name} when={when} />
          </DetailSection>
        )}

        <DetailSection title="Pre-order">
          {b.booking_items.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)", alignItems: "flex-start" }}>
              <Text style={muted}>Nothing ordered yet.</Text>
              {perms.edit && b.status !== "cancelled" && (
                <Button variant="secondary" href={`/bookings/${b.id}/order`}>
                  Add pre-order
                </Button>
              )}
            </div>
          ) : (
            <>
              {b.ordered_at && (
                <Text size="body-small" style={muted}>
                  Last saved by the customer {formatDateTime(b.ordered_at)}.
                </Text>
              )}
              <PagedTable
                packed
                columns={[
                  { label: "Product", sort: "text" },
                  { label: "Qty", align: "right", sort: "number" },
                  { label: "Price", align: "right", sort: "number" },
                  { label: "Total", align: "right", sort: "number" },
                ]}
                rows={b.booking_items.map((i) => {
                  const product = i.product?.name ?? "Deleted product";
                  const variant = i.variant_id ? variantNames.get(i.variant_id) : null;
                  const name = variant ? `${product} · ${variant}` : product;
                  const total = Number(i.qty) * Number(i.unit_price);
                  return {
                    key: i.id,
                    sort: [name, Number(i.qty), Number(i.unit_price), total],
                    node: (
                      <TableRow key={i.id}>
                        <TableCell>{name}</TableCell>
                        <TableCell align="right">{formatNum(Number(i.qty))}</TableCell>
                        <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(Number(i.unit_price))}</TableCell>
                        <TableCell align="right" className="pxl-datatable__td--nowrap">{formatRp(total)}</TableCell>
                      </TableRow>
                    ),
                  };
                })}
              />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(var(--mp-spacing-64), 1fr))", gap: "var(--mp-spacing-8)", alignItems: "start" }}>
                <div>
                  {b.order_note && (
                    <DetailSection title="Customer's note">
                      <Text style={{ whiteSpace: "pre-wrap" }}>{b.order_note}</Text>
                    </DetailSection>
                  )}
                </div>
                <TotalsList
                  subtotalFirst
                  rows={[
                    { label: "Subtotal", value: formatRp(est.subtotal) },
                    { label: "Service charge (5%)", value: formatRp(est.serviceCharge) },
                    { label: "Tax (PB1 10%)", value: formatRp(est.tax) },
                  ]}
                  total={{ label: "Estimate", value: formatRp(est.total) }}
                />
              </div>
            </>
          )}
        </DetailSection>

        {needs.length > 0 && (
          <DetailSection title="Ingredients needed">
            <PagedTable
              columns={[
                { label: "Item", sort: "text" },
                { label: "Needed", align: "right", sort: "number" },
                { label: "In stock", align: "right", sort: "number" },
                { label: "Unit", className: "pxl-datatable__unit" },
              ]}
              rows={needs.map((n) => ({
                key: n.id,
                sort: [n.name, n.needed, n.onHand, null],
                node: (
                  <TableRow key={n.id}>
                    <TableCell>
                      {n.name}
                      {n.type === "prep_item" && <span className="pxl-datatable__sub" style={{ display: "block" }}>Prep item</span>}
                    </TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap"><Qty value={n.needed} unit={n.unit} bare /></TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {n.onHand < n.needed ? (
                        <Text as="span" style={{ color: "var(--mp-colors-text-danger)" }}><Qty value={n.onHand} unit={n.unit} bare /></Text>
                      ) : (
                        <Qty value={n.onHand} unit={n.unit} bare />
                      )}
                    </TableCell>
                    <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{n.unit}</TableCell>
                  </TableRow>
                ),
              }))}
            />
            {noRecipe.length > 0 && (
              <Text size="body-small" style={muted}>
                No recipe yet, so not counted: {noRecipe.join(", ")}.
              </Text>
            )}
          </DetailSection>
        )}

        {b.notes && (
          <DetailSection title="Notes">
            <Text style={{ whiteSpace: "pre-wrap" }}>{b.notes}</Text>
          </DetailSection>
        )}
      </DetailBody>
    </Page>
  );
}
