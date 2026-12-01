"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Badge,
  HeaderBar,
  SegmentedControl,
  SidebarNavLevel1,
  SidebarNavLevel2,
  type SidebarNavItem,
} from "@/components/pixel";
import { MENU, HR_MENU, ORDERS_MENU, filterMenu, type MenuNode } from "@/components/app-sidebar";
import type { SidebarNavSection } from "@/components/pixel/patterns/SidebarNavLevel2";
import { MainNavMobile } from "@/components/main-nav-mobile";
import { OrderShiftSidebar } from "@/components/orders/order-shift-sidebar";
import { isMigratedRoute } from "./migrated-routes";

/*
 * The back-office shell in Pixel 3 (DT2.4 Enterprise): header bar on top, the
 * level-1 nav (the current app's menu), a level-2 panel for a menu item that
 * owns sub-pages, then the content area. Menus and permission filtering come
 * from app-sidebar.tsx so the desktop and mobile navs never drift apart.
 */

type AppKey = "orders" | "store" | "hr";

const APPS: { value: AppKey; label: string; href: string }[] = [
  { value: "orders", label: "Orders", href: "/orders" },
  { value: "store", label: "Store", href: "/inventory/ingredients" },
  { value: "hr", label: "HR", href: "/hr/crew" },
];

// Pixel icon base names (public/pixel-icons/{name}-{outline|fill}.svg) per menu label.
const ICONS: Record<string, string> = {
  Products: "products",
  Recipes: "book",
  Inventory: "warehouse",
  "Prep orders": "task-todo",
  Purchasing: "cart",
  Sales: "sales",
  Reports: "reports",
  Settings: "settings",
  Crew: "people",
  Attendance: "time",
  Schedule: "schedule",
  Overtime: "time",
  "Time off": "calendar",
  Payroll: "wallet",
  Recruitment: "id-card",
  POS: "cart",
  "Online orders": "globe",
  Pipeline: "fulfillment",
};

function appFor(pathname: string): AppKey {
  if (pathname.startsWith("/orders")) return "orders";
  if (pathname.startsWith("/hr")) return "hr";
  return "store";
}

function isLeafActive(pathname: string, href: string) {
  if (href === "/orders") return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}

function leaves(node: MenuNode): string[] {
  if (!node.children) return [node.href];
  return node.children.flatMap((c) => (c === "divider" || "heading" in c ? [] : [c.href]));
}

/** The longest menu href the current path sits under, so /hr/settings/roles/x picks Roles. */
function activeHref(pathname: string, menu: MenuNode[]): string | undefined {
  return menu
    .flatMap(leaves)
    .filter((href) => isLeafActive(pathname, href))
    .sort((a, b) => b.length - a.length)[0];
}

/** Split a node's children into level-2 sections at each divider or heading. */
function sectionsFor(node: MenuNode): SidebarNavSection[] {
  const sections: SidebarNavSection[] = [];
  let current: SidebarNavSection = { id: "s0", title: "", items: [] };
  for (const child of node.children ?? []) {
    if (child === "divider" || "heading" in child) {
      if (current.items.length) sections.push(current);
      current = {
        id: `s${sections.length + 1}`,
        title: child === "divider" ? "" : child.heading,
        items: [],
      };
      continue;
    }
    current.items.push({ id: child.href, label: child.label });
  }
  if (current.items.length) sections.push(current);
  return sections;
}

export function PixelShell({
  canHr,
  permissions,
  pendingOvertime,
  userSlot,
  banner,
  children,
}: {
  canHr: boolean;
  permissions: string[];
  pendingOvertime: number;
  userSlot: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const app = appFor(pathname);
  const raw = app === "orders" ? ORDERS_MENU : app === "hr" ? HR_MENU : MENU;
  const menu = filterMenu(raw, permissions);
  const current = activeHref(pathname, menu);
  const activeNode = menu.find((n) => current !== undefined && leaves(n).includes(current));

  // Which parent's submenu the level-2 panel shows. Follows the route, but a
  // click on another parent previews its submenu without navigating.
  const [picked, setPicked] = useState<{ path: string; label: string } | null>(null);
  const openLabel = picked?.path === pathname ? picked.label : activeNode?.label;
  const openNode = menu.find((n) => n.label === openLabel && n.children);
  const [panelHidden, setPanelHidden] = useState(false);
  const [railOnly, setRailOnly] = useState(false);

  const hasPanel = !!openNode && !panelHidden;
  const items: SidebarNavItem[] = menu.map((node) => ({
    id: node.label,
    label: node.label,
    icon: ICONS[node.label] ?? "home",
    hasChildren: !!node.children,
    badge:
      node.href === "/hr/overtime" && pendingOvertime > 0 ? (
        <Badge variant="solid" color="critical">
          {pendingOvertime}
        </Badge>
      ) : undefined,
  }));

  const select = (label: string) => {
    const node = menu.find((n) => n.label === label);
    if (!node) return;
    if (node.children) {
      setPicked({ path: pathname, label });
      setPanelHidden(false);
    } else {
      router.push(node.href);
    }
  };

  const apps = APPS.filter((a) => a.value !== "hr" || canHr);

  return (
    <div className="h-screen">
      <div className="pxl-layout">
        <HeaderBar
          leading={
            <div className="md:hidden">
              <MainNavMobile canHr={canHr} permissions={permissions} pendingOvertime={pendingOvertime} />
            </div>
          }
          brandSlot={<span className="pxl-shell-brand">Mac</span>}
          userSlot={userSlot}
        >
          <div className="pxl-shell-apps hidden md:block">
            <SegmentedControl
              name="app"
              value={app}
              options={apps.map((a) => ({ value: a.value, label: a.label }))}
              onChange={(v) => {
                const target = apps.find((a) => a.value === v);
                if (target) router.push(target.href);
              }}
            />
          </div>
        </HeaderBar>
        {banner}
        <div className="pxl-layout__container">
          <div className="hidden md:flex">
            <SidebarNavLevel1
              groups={[items]}
              activeId={(openNode ?? activeNode)?.label}
              collapsed={openNode ? true : railOnly}
              showToggle
              toggleLabel={openNode ? (hasPanel ? "Hide submenu" : "Show submenu") : undefined}
              onToggle={() => (openNode ? setPanelHidden((h) => !h) : setRailOnly((r) => !r))}
              onSelect={select}
              getHref={(id) => menu.find((n) => n.label === id)?.href}
              footer={app === "orders" && !openNode && !railOnly ? <OrderShiftSidebar /> : undefined}
            />
            {hasPanel && openNode ? (
              <SidebarNavLevel2
                title={openNode.label}
                items={[]}
                sections={sectionsFor(openNode)}
                activeId={current}
                onSelect={(href) => router.push(href)}
                getHref={(href) => href}
              />
            ) : null}
          </div>
          <div className="pxl-layout__content">
            {isMigratedRoute(pathname) ? children : <div className="pxl-layout__stage">{children}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
