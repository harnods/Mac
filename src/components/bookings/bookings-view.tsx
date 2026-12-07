"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { DatePicker, FilterBar, PageTabs, Tabs } from "@/pixel";

/** The list's tabs, in the title row: upcoming (today on) and past bookings. */
export function BookingsWhenTabs({ when }: { when: "upcoming" | "past" }) {
  const router = useRouter();
  return (
    <PageTabs>
      <Tabs
        hasBorder={false}
        value={when}
        onChange={(v) => router.push(v === "upcoming" ? "/bookings" : "/bookings?when=past")}
        items={[
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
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
