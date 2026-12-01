"use client";

import { LineChart } from "@/pixel";
import { formatDate, formatRp } from "@/lib/format";

/**
 * One rupiah measure per day as a Pixel LineChart (rule/chart-one-axis: one
 * measure, one scale; a single series is named by the title, no legend).
 */
export function ReportDailyChart({
  title,
  days,
}: {
  title: string;
  /** Oldest first: ISO date + amount. */
  days: { date: string; value: number }[];
}) {
  return (
    <LineChart
      title={title}
      ariaLabel={title}
      labels={days.map((d) => formatDate(d.date))}
      series={[{ name: title, values: days.map((d) => d.value) }]}
      formatValue={(v) => formatRp(v)}
    />
  );
}
