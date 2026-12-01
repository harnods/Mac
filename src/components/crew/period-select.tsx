"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/pixel";

/** The attendance log's cutoff period; picking one reloads the page for it (?ym=). */
export function PeriodSelect({
  value,
  options,
}: {
  value: string;
  options: { key: string; label: string }[];
}) {
  const router = useRouter();
  return (
    <Select
      aria-label="Period"
      isFullWidth
      value={value}
      onChange={(e) => router.push(`/me/attendance?ym=${e.target.value}`)}
      options={options.map((o) => ({ value: o.key, label: o.label }))}
    />
  );
}
