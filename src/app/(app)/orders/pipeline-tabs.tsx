"use client";

import { useRouter } from "next/navigation";
import { PageTabs, Tabs } from "@/pixel";

/** The pipeline's station tabs, in the page-title row (outside the stage). */
export function PipelineTabs({ stations, current }: { stations: { code: string; name: string }[]; current: string }) {
  const router = useRouter();
  return (
    <PageTabs>
      <Tabs
        hasBorder={false}
        items={stations.map((s) => ({ value: s.code, label: s.name }))}
        value={current}
        onChange={(v) => router.push(`/orders/pipeline/${v}`)}
      />
    </PageTabs>
  );
}
