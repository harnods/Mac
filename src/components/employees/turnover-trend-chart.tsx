"use client";

import { LineChart } from "@/pixel";

export type TurnoverPoint = { label: string; end: number };

/** Month-end headcount as a Pixel LineChart (one series: the title names it). */
export function TurnoverTrendChart({ data }: { data: TurnoverPoint[] }) {
  return (
    <LineChart
      title="Headcount at month end"
      labels={data.map((d) => d.label)}
      series={[{ name: "Active crew", values: data.map((d) => d.end) }]}
      ariaLabel="Monthly headcount trend"
    />
  );
}
