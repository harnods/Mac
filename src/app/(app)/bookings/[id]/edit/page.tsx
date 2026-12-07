import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { formatNo } from "@/lib/format";
import { Page } from "@/pixel";
import { BookingForm } from "@/components/bookings/booking-form";
import type { BookingKind } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export default async function EditBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!can(profile, P.BOOKINGS_EDIT)) redirect(`/bookings/${id}`);
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select("number, kind, title, customer_name, customer_phone, booking_date, start_time, end_time, pax, notes")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const b = data as { number: number; kind: BookingKind; title: string; customer_name: string; customer_phone: string; booking_date: string; start_time: string; end_time: string; pax: number; notes: string | null };
  return (
    <Page
      title={`Edit booking ${formatNo(b.number)}`}
      breadcrumb={[
        { label: "Bookings", href: "/bookings" },
        { label: `Booking ${formatNo(b.number)}`, href: `/bookings/${id}` },
      ]}
    >
      <BookingForm
        id={id}
        initial={{
          kind: b.kind,
          title: b.title,
          customer_name: b.customer_name,
          customer_phone: b.customer_phone,
          booking_date: b.booking_date,
          start_time: b.start_time.slice(0, 5),
          end_time: b.end_time.slice(0, 5),
          pax: String(b.pax),
          notes: b.notes ?? "",
        }}
      />
    </Page>
  );
}
