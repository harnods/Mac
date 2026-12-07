import Link from "next/link";
import { Button, Icon, Text } from "@/pixel";
import { ChevronLeft, ChevronRight } from "@/pixel/icons";
import { shortTime, type BookingKind, type BookingStatus } from "@/lib/bookings";

export type CalendarBooking = {
  id: string;
  kind: BookingKind;
  title: string;
  customer_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  pax: number;
  status: BookingStatus;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12" → the month before / after. */
function shiftMonth(ym: string, by: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/**
 * A month of bookings, Monday first: each day lists its bookings by time
 * (a private event in its own colour, cancelled ones struck through), and the
 * guests booked that day, so a busy day shows before another booking is taken.
 */
export function BookingsCalendar({ month, today, bookings }: { month: string; today: string; bookings: CalendarBooking[] }) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${pad(i + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  const byDay = new Map<string, CalendarBooking[]>();
  for (const b of [...bookings].sort((a, z) => a.start_time.localeCompare(z.start_time))) {
    byDay.set(b.booking_date, [...(byDay.get(b.booking_date) ?? []), b]);
  }
  const muted = { color: "var(--mp-colors-text-secondary)" };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
        <Button variant="secondary" iconOnly aria-label="Previous month" href={`/bookings/calendar?month=${shiftMonth(month, -1)}`}>
          <Icon size="sm">
            <ChevronLeft />
          </Icon>
        </Button>
        <Button variant="secondary" iconOnly aria-label="Next month" href={`/bookings/calendar?month=${shiftMonth(month, 1)}`}>
          <Icon size="sm">
            <ChevronRight />
          </Icon>
        </Button>
        <Text as="h2" size="h2" weight="semiBold">
          {MONTHS[m - 1]} {y}
        </Text>
        <span style={{ marginLeft: "auto" }}>
          <Button variant="ghost" href={`/bookings/calendar?month=${today.slice(0, 7)}`}>
            This month
          </Button>
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", border: "1px solid var(--mp-colors-border-default)", borderRadius: "var(--pxl-radius-xl)", overflow: "hidden" }}>
        {WEEKDAYS.map((d) => (
          <div key={d} style={{ padding: "var(--mp-spacing-2) var(--mp-spacing-3)", background: "var(--mp-colors-background-neutral-subtle)", borderBottom: "1px solid var(--mp-colors-border-default)" }}>
            <Text size="body-small" weight="semiBold" style={muted}>
              {d}
            </Text>
          </div>
        ))}
        {cells.map((day, i) => {
          const list = day ? byDay.get(day) ?? [] : [];
          const live = list.filter((b) => b.status === "pending" || b.status === "confirmed");
          const guests = live.reduce((s, b) => s + b.pax, 0);
          return (
            <div
              key={i}
              style={{
                minHeight: 112,
                padding: "var(--mp-spacing-2)",
                borderRight: (i + 1) % 7 ? "1px solid var(--mp-colors-border-default)" : undefined,
                borderBottom: i < cells.length - 7 ? "1px solid var(--mp-colors-border-default)" : undefined,
                background: day ? undefined : "var(--mp-colors-background-neutral-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--mp-spacing-1)",
                minWidth: 0,
              }}
            >
              {day && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Text
                    size="body-small"
                    weight={day === today ? "semiBold" : undefined}
                    style={
                      day === today
                        ? { background: "var(--mp-colors-background-success-bold)", color: "#fff", borderRadius: 999, padding: "0 6px" }
                        : undefined
                    }
                  >
                    {Number(day.slice(8))}
                  </Text>
                  {guests > 0 && (
                    <Text size="body-small" style={muted}>
                      {guests} pax
                    </Text>
                  )}
                </div>
              )}
              {list.map((b) => {
                const off = b.status === "cancelled";
                return (
                  <Link
                    key={b.id}
                    href={`/bookings/${b.id}`}
                    title={`${shortTime(b.start_time)}–${shortTime(b.end_time)} ${b.title} (${b.customer_name}), ${b.pax} pax`}
                    style={{
                      display: "block",
                      padding: "2px 6px",
                      borderRadius: 6,
                      fontSize: 12,
                      lineHeight: "18px",
                      textDecoration: off ? "line-through" : "none",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      color: off ? "var(--mp-colors-text-secondary)" : "var(--mp-colors-text-default)",
                      background: off
                        ? "transparent"
                        : b.kind === "event"
                          ? "var(--mp-colors-background-warning)"
                          : "var(--mp-colors-background-information)",
                    }}
                  >
                    {shortTime(b.start_time)} {b.title} · {b.pax}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      <Text size="body-small" style={muted}>
        Blue: reservation. Yellow: private event (takes the place for its hours). Struck through: cancelled.
      </Text>
    </div>
  );
}
