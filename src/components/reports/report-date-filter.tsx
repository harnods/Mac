"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition } from "react";
import { FilterBar, Input } from "@/pixel";

/**
 * A report's filter bar: the From / To dates, synced to ?from= and ?to= so
 * the server page computes the figures for that range.
 */
export function ReportDateFilter({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, start] = useTransition();

  function setParam(key: "from" | "to", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    start(() => router.replace(`${pathname}?${params.toString()}`));
  }

  return (
    <FilterBar
      left={
        <>
          <Input
            type="date"
            aria-label="From date"
            prefix="From"
            defaultValue={from}
            onChange={(e) => setParam("from", e.target.value)}
          />
          <Input
            type="date"
            aria-label="To date"
            prefix="To"
            defaultValue={to}
            onChange={(e) => setParam("to", e.target.value)}
          />
        </>
      }
    />
  );
}
