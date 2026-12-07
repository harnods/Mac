import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { formatNo } from "@/lib/format";
import { Page } from "@/pixel";
import { loadMenuBook } from "@/components/menu-book/menu-book";
import { toOrderMenu } from "@/components/bookings/order-menu";
import { AdminOrder } from "@/components/bookings/admin-order";
import type { PayMode } from "@/lib/bookings";

export const dynamic = "force-dynamic";

type OrderRow = { id: string; guest_name: string; note: string | null; booking_items: { product_id: string; variant_id: string | null; qty: number }[] };

/** Add a guest's order to a booking, or change one (?order=…), from the back office: the same picker the guests' link has. */
export default async function BookingOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ order?: string }> }) {
  const [{ id }, { order: orderId }] = await Promise.all([params, searchParams]);
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) redirect(`/bookings/${id}`);
  const supabase = await createClient();
  const [{ data }, { data: orderData }, menu] = await Promise.all([
    supabase.from("bookings").select("number, pay_mode, budget_per_guest").eq("id", id).maybeSingle(),
    orderId
      ? supabase.from("booking_orders").select("id, guest_name, note, booking_items(product_id, variant_id, qty)").eq("id", orderId).eq("booking_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
    loadMenuBook(supabase, profile.tenant_id),
  ]);
  if (!data || (orderId && !orderData)) notFound();
  const b = data as { number: number; pay_mode: PayMode; budget_per_guest: number | null };
  const number = formatNo(b.number);
  // The back office may go over a hard budget (the organizer agreed it); the split still shows.
  const pay = { mode: b.pay_mode, budget: b.budget_per_guest == null ? null : Number(b.budget_per_guest), hardLimit: false };
  const order = orderData as OrderRow | null;
  return (
    <Page
      title={order ? `${order.guest_name}'s order` : "Add order"}
      breadcrumb={[
        { label: "Bookings", href: "/bookings" },
        { label: `Booking ${number}`, href: `/bookings/${id}` },
      ]}
    >
      <div style={{ maxWidth: "var(--form-max-width)" }}>
        <AdminOrder
          bookingId={id}
          orderId={order?.id ?? null}
          menu={toOrderMenu(menu)}
          initial={(order?.booking_items ?? []).map((i) => ({ ...i, qty: Number(i.qty) }))}
          initialName={order?.guest_name ?? ""}
          initialNote={order?.note ?? ""}
          pay={pay}
        />
      </div>
    </Page>
  );
}
