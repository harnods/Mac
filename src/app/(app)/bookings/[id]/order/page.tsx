import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { formatNo } from "@/lib/format";
import { Page } from "@/pixel";
import { loadMenuBook } from "@/components/menu-book/menu-book";
import { toOrderMenu } from "@/components/bookings/order-menu";
import { AdminOrder } from "@/components/bookings/admin-order";

export const dynamic = "force-dynamic";

/** Edit a booking's pre-order from the back office (the same picker the customer's link has). */
export default async function BookingOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile || !can(profile, P.BOOKINGS_EDIT)) redirect(`/bookings/${id}`);
  const supabase = await createClient();
  const [{ data }, menu] = await Promise.all([
    supabase.from("bookings").select("number, pax, booking_items(product_id, variant_id, qty)").eq("id", id).maybeSingle(),
    loadMenuBook(supabase, profile.tenant_id),
  ]);
  if (!data) notFound();
  const b = data as { number: number; pax: number; booking_items: { product_id: string; variant_id: string | null; qty: number }[] };
  return (
    <Page
      title={`Pre-order for booking ${formatNo(b.number)}`}
      breadcrumb={[
        { label: "Bookings", href: "/bookings" },
        { label: `Booking ${formatNo(b.number)}`, href: `/bookings/${id}` },
      ]}
    >
      <div style={{ maxWidth: "var(--form-max-width)" }}>
        <AdminOrder id={id} menu={toOrderMenu(menu)} initial={b.booking_items.map((i) => ({ ...i, qty: Number(i.qty) }))} pax={b.pax} />
      </div>
    </Page>
  );
}
