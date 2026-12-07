import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { Banner, Text } from "@/pixel";
import { getPublicBooking } from "@/app/actions/bookings";
import { tenantAdminFor } from "@/lib/tenant";
import { loadMenuBook } from "@/components/menu-book/menu-book";
import { toOrderMenu } from "@/components/bookings/order-menu";
import { PublicOrder } from "@/components/bookings/public-order";
import { kindLabel, shortTime } from "@/lib/bookings";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export const metadata = { title: "Your booking", robots: { index: false, follow: false } };

/**
 * The link an admin sends a customer after taking their booking by phone
 * (/b/K7Q2): the booking's day, time and guests, everyone's orders so far,
 * and the menu to add your own from. The booker passes it to their group, so
 * each guest picks their own. No sign-in: the code is the key.
 */
export default async function BookingLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const booking = await getPublicBooking(code);
  if (!booking) notFound();
  const data = await loadMenuBook(tenantAdminFor(booking.tenantId), booking.tenantId);
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${booking.booking_date}T00:00:00Z`));
  const muted = { color: "var(--mp-colors-text-secondary)" };

  return (
    <div style={{ background: "var(--mp-colors-background-stage)", minHeight: "100vh", flexShrink: 0 }}>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "var(--mp-spacing-6) var(--mp-spacing-4) 0", display: "flex", flexDirection: "column", gap: "var(--mp-spacing-6)" }}>
        <header style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small logo, as uploaded */}
          {data.coverLogo && <img src={data.coverLogo} alt="" style={{ width: 80, height: "auto" }} />}
          {data.brand.name && (
            <Text as="p" size="h3" weight="semiBold">
              {data.brand.name}
            </Text>
          )}
        </header>

        <section
          style={{
            border: "1px solid var(--mp-colors-border-default)",
            borderRadius: "var(--pxl-radius-xl)",
            padding: "var(--mp-spacing-5)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--mp-spacing-1)",
          }}
        >
          <Text as="h1" size="h2" weight="semiBold">
            {booking.firstName ? `Hi ${booking.firstName}, your booking` : "Your booking"}
          </Text>
          <Text weight="semiBold">{booking.title}</Text>
          <Text>{day}</Text>
          <Text>
            {shortTime(booking.start_time)}–{shortTime(booking.end_time)} · {booking.pax} guest{booking.pax === 1 ? "" : "s"} · {kindLabel(booking.kind)}
          </Text>
          <Text size="body-small" style={muted}>
            Booking code {booking.code}
          </Text>
        </section>

        {booking.status === "cancelled" ? (
          <Banner variant="warning">This booking was cancelled. Please contact us if this isn&apos;t right.</Banner>
        ) : !booking.open ? (
          <Banner variant="info">The order for this booking is closed. Here&apos;s what was ordered.</Banner>
        ) : (
          <Text style={muted}>
            Pick what you&apos;d like to have ready for your visit and add it under your name. Estimates include service charge and tax; the final bill may
            differ. Orders can be changed until the day of the booking, and we&apos;ll check the list with you before then.
          </Text>
        )}

        <PublicOrder code={booking.code} menu={toOrderMenu(data)} orders={booking.orders} pax={booking.pax} open={booking.open} pay={booking.pay} />
      </div>
    </div>
  );
}
