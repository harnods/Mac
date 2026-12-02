"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, Tabs, Text } from "@/pixel";

// "2026-06-25" -> parts
function parse(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return { y, m: m - 1, d }; // m zero-based
}
function pad(n: number) {
  return String(n).padStart(2, "0");
}
function ymd(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Pick the day (?date=YYYY-MM-DD): a month Select, then the month's days as a
 * Pixel Tabs strip (weekday over the day number; today reads "Today"). Used by
 * the back-office attendance list and the crew app's schedule.
 */
export function AttendanceDateBar({ selectedDate, today }: { selectedDate: string; today: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const stripRef = useRef<HTMLDivElement>(null);

  const sel = parse(selectedDate);
  const daysInMonth = new Date(sel.y, sel.m + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Month options: 12 months back through 1 month ahead of today.
  const t = parse(today);
  const monthOptions = Array.from({ length: 14 }, (_, i) => {
    const offset = i - 12; // -12 .. +1
    const date = new Date(t.y, t.m + offset, 1);
    return { y: date.getFullYear(), m: date.getMonth() };
  }).reverse();
  const monthKey = (y: number, m: number) => `${y}-${pad(m + 1)}`;

  function pushDate(next: string) {
    const sp = new URLSearchParams(params.toString());
    sp.set("date", next);
    sp.delete("page");
    start(() => router.replace(`${pathname}?${sp.toString()}`, { scroll: false }));
  }

  function selectMonth(key: string) {
    const [y, m] = key.split("-").map(Number);
    // Keep today if navigating to the current month, else first of month.
    const target = y === t.y && m - 1 === t.m ? today : ymd(y, m - 1, 1);
    pushDate(target);
  }

  // Scroll the selected day into view whenever it changes.
  useEffect(() => {
    stripRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [selectedDate]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
      <div style={{ width: "var(--mp-sizes-56)" }}>
        <Select
          aria-label="Month"
          value={monthKey(sel.y, sel.m)}
          onChange={(e) => selectMonth(e.target.value)}
          options={monthOptions.map(({ y, m }) => ({ value: monthKey(y, m), label: `${MONTH[m]} ${y}` }))}
          isFullWidth
        />
      </div>

      <div ref={stripRef}>
        <Tabs
          isFitted
          value={selectedDate}
          onChange={pushDate}
          items={days.map((d) => {
            const dateStr = ymd(sel.y, sel.m, d);
            const weekday = new Date(sel.y, sel.m, d).getDay();
            return {
              value: dateStr,
              label: (
                // Today is boxed so it's easy to find.
                <span
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    padding: "var(--mp-spacing-1) var(--mp-spacing-2)",
                    borderRadius: "var(--mp-radii-md)",
                    border:
                      dateStr === today
                        ? "var(--mp-border-widths-sm) solid var(--mp-colors-border-bold)"
                        : "var(--mp-border-widths-sm) solid transparent",
                  }}
                >
                  <Text as="span" size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
                    {dateStr === today ? "Today" : WEEKDAY[weekday]}
                  </Text>
                  <Text as="span" weight="semiBold">
                    {d}
                  </Text>
                </span>
              ),
            };
          })}
        />
      </div>
    </div>
  );
}
