"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition } from "react";
import { DatePicker, FilterBar, Select, Text } from "@/pixel";
import { formatDate } from "@/lib/format";
import { PERIOD_LABELS, type ReportPeriod } from "@/lib/reports";

export type ReportSelect = {
  /** The URL parameter it sets (?group=week). */
  param: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
};

/**
 * A report's filter bar: the period (Today, This week, Last month, This year …
 * or a custom range, synced to ?period=, and ?from= / ?to= for a custom one)
 * and any report-specific selects, each synced to its own parameter. A preset
 * shows its dates beside it; a custom range shows the From / To fields.
 * Leave `range` out for a report that is "as of now" (stock value).
 */
export function ReportDateFilter({ range, selects = [] }: { range?: ReportPeriod; selects?: ReportSelect[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, start] = useTransition();

  function update(set: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(set)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    start(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  function pickPeriod(value: string) {
    if (!range) return;
    // Custom starts from the dates on screen, so nothing jumps.
    if (value === "custom") update({ period: "custom", from: range.from, to: range.to });
    else update({ period: value, from: null, to: null });
  }

  const dates = range ? (range.from === range.to ? formatDate(range.from) : `${formatDate(range.from)} – ${formatDate(range.to)}`) : "";

  return (
    <FilterBar
      left={
        <>
          {range && (
            <>
              <Select
                aria-label="Period"
                value={range.period}
                onChange={(e) => pickPeriod(e.target.value)}
                options={range.presets.map((p) => ({ value: p, label: PERIOD_LABELS[p] }))}
              />
              {range.period === "custom" ? (
                <>
                  <DatePicker
                    isFullWidth={false}
                    aria-label="From date"
                    prefix="From"
                    value={range.from}
                    max={range.to || undefined}
                    onChange={(v) => update({ period: "custom", from: v })}
                  />
                  <DatePicker
                    isFullWidth={false}
                    aria-label="To date"
                    prefix="To"
                    value={range.to}
                    min={range.from || undefined}
                    onChange={(v) => update({ period: "custom", to: v })}
                  />
                </>
              ) : (
                <Text as="span" style={{ color: "var(--mp-colors-text-secondary)", whiteSpace: "nowrap" }}>
                  {dates}
                </Text>
              )}
            </>
          )}
          {selects.map((s) => (
            <Select
              key={s.param}
              aria-label={s.label}
              value={s.value}
              onChange={(e) => update({ [s.param]: e.target.value })}
              options={s.options}
            />
          ))}
        </>
      }
    />
  );
}
