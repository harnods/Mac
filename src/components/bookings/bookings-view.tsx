"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { DateRangePicker, FilterBar, PageTabs, Tabs, UrlFilterSelect } from "@/pixel";

const TAB_HREF = { upcoming: "/bookings", past: "/bookings?when=past", calendar: "/bookings/calendar" } as const;

/** The Bookings page's tabs, in the title row: upcoming (today on) and past bookings, and the month calendar. */
export function BookingsWhenTabs({ when }: { when: keyof typeof TAB_HREF }) {
  const router = useRouter();
  return (
    <PageTabs>
      <Tabs
        hasBorder={false}
        value={when}
        onChange={(v) => router.push(TAB_HREF[v as keyof typeof TAB_HREF])}
        items={[
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
          { value: "calendar", label: "Calendar" },
        ]}
      />
    </PageTabs>
  );
}

/** Preparation's filters: the period (?from= / ?to=, the advanced date picker) and one booking in it (?booking=). */
export function PrepRange({ from, to, today, bookings }: { from: string; to: string; today: string; bookings: { value: string; label: string }[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const go = (range: { from: string; to: string }) => {
    const q = new URLSearchParams(params.toString());
    q.set("from", range.from);
    q.set("to", range.to);
    router.replace(`/bookings/preparation?${q.toString()}`, { scroll: false });
  };
  return (
    <FilterBar
      left={
        <>
          <DateRangePicker aria-label="Period" value={{ from, to }} onChange={go} presets={prepPresets(today)} />
          <UrlFilterSelect param="booking" placeholder="All bookings" options={bookings} isSearchable />
        </>
      }
    />
  );
}

/** Shortcuts for what's coming up: bookings are prepared ahead. */
function prepPresets(today: string) {
  const add = (iso: string, days: number) => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const [y, m] = today.split("-").map(Number);
  const monthEnd = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  return [
    { label: "Today", from: today, to: today },
    { label: "Tomorrow", from: add(today, 1), to: add(today, 1) },
    { label: "Next 7 days", from: today, to: add(today, 6) },
    { label: "Next 14 days", from: today, to: add(today, 13) },
    { label: "Rest of this month", from: today, to: monthEnd(y, m) },
    { label: "Next month", from: `${nextY}-${String(nextM).padStart(2, "0")}-01`, to: monthEnd(nextY, nextM) },
  ];
}
