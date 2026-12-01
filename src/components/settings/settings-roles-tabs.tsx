"use client";

import { usePathname, useRouter } from "next/navigation";
import { Tabs } from "@/pixel";

const TABS = [
  { label: "Roles", value: "/hr/settings/roles" },
  { label: "Users", value: "/hr/settings/users" },
];

/** Roles | Users — each tab is its own route. */
export function SettingsRolesTabs() {
  const pathname = usePathname();
  const router = useRouter();
  const active = TABS.find((t) => pathname === t.value)?.value ?? TABS[0].value;
  return <Tabs items={TABS} value={active} onChange={(href) => router.push(href)} />;
}
