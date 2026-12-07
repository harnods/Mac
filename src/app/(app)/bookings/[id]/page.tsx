import Link from "next/link";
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
import { RemoveGuestOrder } from "@/components/bookings/admin-order";
import { BookingPayments } from "@/components/bookings/booking-payments";
import { todayJakarta } from "@/lib/reports";
import { getVariantNames } from "@/lib/product-variants-server";
import { ingredientNeeds } from "@/lib/booking-needs";
import { BOOKING_STATUS, PAY_MODES, bookingClashes, estimate, kindLabel, payLine, shortTime, splitPay, type BookingKind, type BookingStatus, type ClashBooking, type DpMode, type PayMode, type PaySettings, dpDue, dpState } from "@/lib/bookings";
import type { Updater } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

type Detail = {
  id: string;
  number: number;
  code: string;
  title: string;
  kind: BookingKind;
  customer_name: string;
  customer_phone: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: number;
  notes: string | null;
  status: BookingStatus;
  pay_mode: PayMode;
  budget_per_guest: number | null;
  budget_hard_limit: boolean;
  dp_mode: DpMode;
  dp_value: number | null;
  dp_due_date: string | null;
  dp_refunded: boolean;
  booking_payments: { id: string; paid_on: string; amount: number; method: string; note: string | null; proof_path: string | null; created_at: string }[];
  created_at: string;
  creator: Updater | null;
  booking_orders: {
    id: string;
    guest_name: string;
    note: string | null;
    created_at: string;
    booking_items: { id: string; product_id: string; variant_id: string | null; qty: number; unit_price: number; product: { name: string } | null }[];
  }[];
};

/** A booking: when and who, its link for the customer, the pre-order with the estimate, and the ingredients it needs. */
export default async function BookingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ record?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const recordDp = sp.record === "down-payment";
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "bookings");
  if (!perms.view && perms.create) redirect("/bookings");
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, number, code, title, kind, customer_name, customer_phone, booking_date, start_time, end_time, pax, notes, status, pay_mode, budget_per_guest, budget_hard_limit, dp_mode, dp_value, dp_due_date, dp_refunded, booking_payments(id, paid_on, amount, method, note, proof_path, created_at), created_at, creator:profiles!created_by(full_name,email), booking_orders(id, guest_name, note, created_at, booking_items(id, product_id, variant_id, qty, unit_price, product:items!product_id(name)))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const b = data as unknown as Detail;
  const orders = [...b.booking_orders].sort((x, y) => x.created_at.localeCompare(y.created_at));
  const items = orders.flatMap((o) => o.booking_items);

  const lines = items.map((i) => ({ product_id: i.product_id, variant_id: i.variant_id, qty: Number(i.qty) }));
  const [variantNames, { needs, noRecipe }, { data: sameDay }, { data: settings }] = await Promise.all([
    getVariantNames(supabase, items.map((i) => i.variant_id ?? "")),
    ingredientNeeds(supabase, lines),
    supabase.from("bookings").select("id, number, title, kind, customer_name, booking_date, start_time, end_time, pax, status").eq("booking_date", b.booking_date),
    supabase.from("business_settings").select("booking_capacity").eq("id", 1).maybeSingle(),
  ]);
  const est = estimate(items.map((i) => ({ qty: Number(i.qty), unitPrice: Number(i.unit_price) })));
  const itemName = (i: Detail["booking_orders"][number]["booking_items"][number]) => {
    const product = i.product?.name ?? "Deleted product";
    const variant = i.variant_id ? variantNames.get(i.variant_id) : null;
    return variant ? `${product} · ${variant}` : product;
  };
  // What the kitchen makes: every guest's items added up per product and variant.
  const toPrepare = new Map<string, { name: string; qty: number; total: number }>();
  for (const i of items) {
    const k = `${i.product_id}:${i.variant_id ?? ""}`;
    const row = toPrepare.get(k) ?? { name: itemName(i), qty: 0, total: 0 };
    row.qty += Number(i.qty);
    row.total += Number(i.qty) * Number(i.unit_price);
    toPrepare.set(k, row);
  }
  const canChangeOrders = perms.edit && b.status !== "cancelled";
  const pay: PaySettings = { mode: b.pay_mode, budget: b.budget_per_guest == null ? null : Number(b.budget_per_guest), hardLimit: b.budget_hard_limit };
  const shared = pay.mode !== "guest";
  const orderSplit = (o: Detail["booking_orders"][number]) =>
    splitPay(estimate(o.booking_items.map((i) => ({ qty: Number(i.qty), unitPrice: Number(i.unit_price) }))).total, pay);
  const organizerTotal = orders.reduce((s, o) => s + orderSplit(o).organizer, 0);
  const payments = [...b.booking_payments].sort((x, y) => y.paid_on.localeCompare(x.paid_on) || y.created_at.localeCompare(x.created_at));
  const dpPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const dpAsked = dpDue(b.dp_mode, b.dp_value == null ? null : Number(b.dp_value), est.total);
  const today = todayJakarta();
  const dp = dpState(b.dp_mode, dpAsked, dpPaid, b.dp_due_date, today);
  const live = b.status === "pending" || b.status === "confirmed";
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
            { label: "Title", value: b.title },
            { label: "Date", value: when },
            { label: "Customer", value: b.customer_phone ? `${b.customer_name} · ${b.customer_phone}` : b.customer_name },
            { label: "Type", value: kindLabel(b.kind) },
            { label: "Guests", value: String(b.pax) },
            { label: "Payment", value: pay.mode === "guest" ? PAY_MODES[0].label : payLine(pay, formatRp) },
            { label: "Status", value: <Badge color={BOOKING_STATUS[b.status].color}>{BOOKING_STATUS[b.status].label}</Badge> },
            { label: "Created", value: <WhenWho when={formatDateTime(b.created_at)} who={updaterName(b.creator)} /> },
          ]}
          emphasis={{ label: "Estimate", value: items.length ? formatRp(est.total) : "—" }}
        />

        {b.status !== "cancelled" && (
          <DetailSection title="Link for the customer">
            <Text style={muted}>Send this link to the customer. They can pass it to their group, and each guest adds their own order until the day of the booking.</Text>
            <BookingLink code={b.code} phone={b.customer_phone} name={b.customer_name} when={when} />
          </DetailSection>
        )}

        <DetailSection
          title="Orders"
          actions={
            canChangeOrders ? (
              <Button variant="secondary" href={`/bookings/${b.id}/order`}>
                Add order
              </Button>
            ) : undefined
          }
        >
          {orders.length === 0 ? (
            <Text style={muted}>Nothing ordered yet. Guests add their orders through the link.</Text>
          ) : (
            <>
              <Text size="body-small" style={muted}>
                {orders.length} of {b.pax} guest{b.pax === 1 ? "" : "s"} ordered. Check the list with {b.customer_name} before the day.
              </Text>
              <PagedTable
                progressive={{ noun: "orders" }}
                columns={[
                  { label: "Guest", sort: "text" },
                  { label: "Items", sort: "text" },
                  { label: "Estimate", align: "right", sort: "number" },
                  ...(shared
                    ? [
                        { label: "Organizer", align: "right" as const, sort: "number" as const },
                        { label: "Guest pays", align: "right" as const, sort: "number" as const },
                      ]
                    : []),
                  ...(canChangeOrders ? [{ label: "", "aria-label": "Remove" }] : []),
                ]}
                rows={orders.map((o) => {
                  const list = o.booking_items.map((i) => `${formatNum(Number(i.qty))}× ${itemName(i)}`).join(", ");
                  // Service charge and tax included, so it adds up with the organizer's and the guest's shares.
                  const total = estimate(o.booking_items.map((i) => ({ qty: Number(i.qty), unitPrice: Number(i.unit_price) }))).total;
                  const split = orderSplit(o);
                  return {
                    key: o.id,
                    sort: [o.guest_name, list, total, ...(shared ? [split.organizer, split.guest] : []), ...(canChangeOrders ? [null] : [])],
                    node: (
                      <TableRow key={o.id}>
                        <TableCell className="pxl-datatable__td--nowrap">
                          {canChangeOrders ? <Link href={`/bookings/${b.id}/order?order=${o.id}`}>{o.guest_name}</Link> : o.guest_name}
                        </TableCell>
                        <TableCell>
                          {list}
                          {o.note && (
                            <span className="pxl-datatable__sub" style={{ display: "block", whiteSpace: "pre-wrap" }}>
                              {o.note}
                            </span>
                          )}
                        </TableCell>
                        <TableCell align="right" className="pxl-datatable__td--nowrap">
                          {formatRp(total)}
                        </TableCell>
                        {shared && (
                          <>
                            <TableCell align="right" className="pxl-datatable__td--nowrap">
                              {formatRp(split.organizer)}
                            </TableCell>
                            <TableCell align="right" className="pxl-datatable__td--nowrap">
                              {split.guest ? formatRp(split.guest) : "—"}
                            </TableCell>
                          </>
                        )}
                        {canChangeOrders && (
                          <TableCell align="right">
                            <RemoveGuestOrder bookingId={b.id} orderId={o.id} guest={o.guest_name} />
                          </TableCell>
                        )}
                      </TableRow>
                    ),
                  };
                })}
              />
            </>
          )}
        </DetailSection>

        {toPrepare.size > 0 && (
          <DetailSection title="To prepare">
            <PagedTable
              packed
              progressive={{ noun: "products" }}
              columns={[
                { label: "Product", sort: "text" },
                { label: "Qty", align: "right", sort: "number" },
                { label: "Total", align: "right", sort: "number" },
              ]}
              rows={[...toPrepare.entries()].map(([k, r]) => ({
                key: k,
                sort: [r.name, r.qty, r.total],
                node: (
                  <TableRow key={k}>
                    <TableCell>{r.name}</TableCell>
                    <TableCell align="right">{formatNum(r.qty)}</TableCell>
                    <TableCell align="right" className="pxl-datatable__td--nowrap">
                      {formatRp(r.total)}
                    </TableCell>
                  </TableRow>
                ),
              }))}
            />
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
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
            {dpPaid > 0 && b.status !== "cancelled" ? (
              // The down payment comes off the bill (off the organizer's share when the organizer pays).
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <TotalsList
                  rows={[
                    { label: "Down payment paid", value: `−${formatRp(dpPaid)}` },
                    { label: "Organizer still pays", value: formatRp(Math.max(organizerTotal - dpPaid, 0)), hidden: !shared },
                    { label: "Guests pay", value: formatRp(est.total - organizerTotal), hidden: !shared },
                  ]}
                  total={{ label: "Left to pay", value: formatRp(Math.max(est.total - dpPaid, 0)) }}
                />
              </div>
            ) : (
              shared && (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <TotalsList
                    rows={[{ label: "Organizer pays", value: formatRp(organizerTotal) }]}
                    total={{ label: "Guests pay", value: formatRp(est.total - organizerTotal) }}
                  />
                </div>
              )
            )}
          </DetailSection>
        )}

        {(b.dp_mode !== "none" || payments.length > 0 || perms.edit) && (
          <BookingPayments
            bookingId={b.id}
            canEdit={perms.edit}
            mode={b.dp_mode}
            value={b.dp_value == null ? null : Number(b.dp_value)}
            dueDate={b.dp_due_date}
            due={dpAsked}
            paid={dpPaid}
            state={dp}
            status={b.status}
            refunded={b.dp_refunded}
            today={today}
            openRecord={recordDp && perms.edit && b.status !== "cancelled"}
            show={b.dp_mode !== "none" || payments.length > 0}
            payments={payments.map((p) => ({ id: p.id, paid_on: p.paid_on, amount: Number(p.amount), method: p.method, note: p.note, has_proof: !!p.proof_path }))}
          />
        )}

        {needs.length > 0 && (
          <DetailSection title="Ingredients needed">
            <PagedTable
              progressive={{ noun: "items" }}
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
