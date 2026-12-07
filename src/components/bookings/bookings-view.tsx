"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { DatePicker, FilterBar, PageTabs, Tabs } from "@/pixel";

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

/** Preparation's date range (?from= / ?to=). */
export function PrepRange({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const go = (k: "from" | "to", v: string) => {
    const q = new URLSearchParams(params.toString());
    q.set(k, v);
    router.replace(`/bookings/preparation?${q.toString()}`, { scroll: false });
  };
  return (
    <FilterBar
      left={
        <>
          <DatePicker isFullWidth={false} aria-label="From date" prefix="From" value={from} max={to} onChange={(v) => go("from", v)} />
          <DatePicker isFullWidth={false} aria-label="To date" prefix="To" value={to} min={from} onChange={(v) => go("to", v)} />
        </>
      }
    />
  );
}
