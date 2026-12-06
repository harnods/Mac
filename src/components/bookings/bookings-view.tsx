"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { DatePicker, FilterBar, PageTabs, SegmentedControl, Tabs } from "@/pixel";

export type BookingsViewKey = "list" | "calendar" | "prep";

/** The page's tabs, in the title row: the list, the calendar, and what to prepare. */
export function BookingsTabs({ view }: { view: BookingsViewKey }) {
  const router = useRouter();
  return (
    <PageTabs>
      <Tabs
        hasBorder={false}
        value={view}
        onChange={(v) => router.push(v === "list" ? "/bookings" : `/bookings?view=${v}`)}
        items={[
          { value: "list", label: "List" },
          { value: "calendar", label: "Calendar" },
          { value: "prep", label: "Preparation" },
        ]}
      />
    </PageTabs>
  );
}

/** The list's filter: upcoming (today on) or past bookings. */
export function BookingsListFilter({ when }: { when: "upcoming" | "past" }) {
  const router = useRouter();
  return (
    <FilterBar
      left={
        <SegmentedControl
          name="bookings-when"
          ariaLabel="When"
          value={when}
          onChange={(v) => router.replace(v === "upcoming" ? "/bookings" : "/bookings?when=past", { scroll: false })}
          options={[
            { value: "upcoming", label: "Upcoming" },
            { value: "past", label: "Past" },
          ]}
        />
      }
    />
  );
}

/** Preparation's date range (?from= / ?to=). */
export function PrepRange({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const go = (k: "from" | "to", v: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("view", "prep");
    q.set(k, v);
    router.replace(`/bookings?${q.toString()}`, { scroll: false });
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
