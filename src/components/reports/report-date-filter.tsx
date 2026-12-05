"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition } from "react";
import { DatePicker, FilterBar, Select } from "@/pixel";

export type ReportSelect = {
  /** The URL parameter it sets (?group=week). */
  param: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
};

/**
 * A report's filter bar: the From / To dates (synced to ?from= and ?to=) and
 * any report-specific selects (each synced to its own parameter), so the
 * server page computes the figures for them. `dates={false}` for a report
 * that is "as of now" (stock value).
 */
export function ReportDateFilter({
  from,
  to,
  selects = [],
  dates = true,
}: {
  from?: string;
  to?: string;
  selects?: ReportSelect[];
  dates?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, start] = useTransition();

  function setParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    start(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  return (
    <FilterBar
      left={
        <>
          {dates && (
            <>
              <DatePicker
                isFullWidth={false}
                aria-label="From date"
                prefix="From"
                value={from ?? ""}
                max={to || undefined}
                onChange={(v) => setParam("from", v)}
              />
              <DatePicker
                isFullWidth={false}
                aria-label="To date"
                prefix="To"
                value={to ?? ""}
                min={from || undefined}
                onChange={(v) => setParam("to", v)}
              />
            </>
          )}
          {selects.map((s) => (
            <Select
              key={s.param}
              aria-label={s.label}
              value={s.value}
              onChange={(e) => setParam(s.param, e.target.value)}
              options={s.options}
            />
          ))}
        </>
      }
    />
  );
}
