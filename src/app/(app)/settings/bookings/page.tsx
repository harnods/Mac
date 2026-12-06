import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { Page } from "@/pixel";
import { getBookingCapacity } from "@/app/actions/bookings";
import { BookingSettingsForm } from "@/components/bookings/booking-settings-form";

export const dynamic = "force-dynamic";

export default async function BookingSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") redirect("/settings");
  return (
    <Page title="Bookings">
      <BookingSettingsForm capacity={await getBookingCapacity()} />
    </Page>
  );
}
