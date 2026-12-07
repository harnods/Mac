import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/reports";
import { Page } from "@/pixel";
import { bookingsAccess } from "@/components/bookings/bookings-access";
import { BookingsWhenTabs } from "@/components/bookings/bookings-view";
import { BookingsCalendar, type CalendarBooking } from "@/components/bookings/bookings-calendar";

export const dynamic = "force-dynamic";

/** The Bookings page's Calendar tab: bookings by month, side by side, so a new one doesn't clash. */
export default async function BookingsCalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const access = await bookingsAccess("Bookings");
  if (access.blocked) return access.blocked;
  const today = todayJakarta();
  const supabase = await createClient();
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : today.slice(0, 7);
  const [yy, mm] = month.split("-").map(Number);
  const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const { data } = await supabase
    .from("bookings")
    .select("id, title, kind, customer_name, booking_date, start_time, end_time, pax, status")
    .gte("booking_date", `${month}-01`)
    .lte("booking_date", `${month}-${String(last).padStart(2, "0")}`);
  const body: React.ReactNode = <BookingsCalendar month={month} today={today} bookings={(data ?? []) as CalendarBooking[]} />;

  return (
    <Page title="Bookings" actions={access.newButton}>
      <BookingsWhenTabs when="calendar" />
      {body}
    </Page>
  );
}
