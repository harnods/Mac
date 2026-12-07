import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { todayJakarta } from "@/lib/reports";
import { BookingForm } from "@/components/bookings/booking-form";

export const dynamic = "force-dynamic";

/** New booking, taken over the phone. Then the customer gets the link to pre-order. */
export default async function NewBookingPage() {
  const profile = await getCurrentProfile();
  if (!can(profile, P.BOOKINGS_CREATE)) redirect("/bookings");
  return (
    <Page title="New booking" breadcrumb={[{ label: "Bookings", href: "/bookings" }]}>
      <BookingForm
        initial={{ kind: "reservation", title: "", customer_name: "", customer_phone: "", booking_date: todayJakarta(), start_time: "12:00", end_time: "14:00", pax: "2", notes: "", pay_mode: "guest", budget_per_guest: "", budget_hard_limit: false, dp_mode: "none", dp_value: "", dp_due_date: "" }}
      />
    </Page>
  );
}
