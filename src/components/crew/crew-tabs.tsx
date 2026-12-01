"use client";

import { useRouter } from "next/navigation";
import { PageTabs, Tabs } from "@/pixel";

/** Pixel Tabs where each tab is a URL (the server page renders the panel). */
export function CrewTabs({ items, value }: { items: { label: string; href: string }[]; value: string }) {
  const router = useRouter();
  return (
    <PageTabs>
      <Tabs
        hasBorder={false}
        items={items.map((i) => ({ value: i.href, label: i.label }))}
        value={value}
        onChange={(href) => router.push(href)}
      />
    </PageTabs>
  );
}
