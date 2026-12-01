"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition } from "react";
import { Select } from "@/pixel";

/** The report's year picker (?year=), for the filter bar. */
export function ReportYearFilter({ years, value }: { years: number[]; value: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();

  function push(year: string) {
    const sp = new URLSearchParams(params.toString());
    sp.set("year", year);
    start(() => router.replace(`${pathname}?${sp.toString()}`, { scroll: false }));
  }

  return (
    <Select
      aria-label="Year"
      value={String(value)}
      onChange={(e) => push(e.target.value)}
      options={years.map((y) => ({ value: String(y), label: String(y) }))}
    />
  );
}
