"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Badge,
  BaseLayout,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  HeaderBar,
  PageTitle,
  SidebarNavLevel1,
  SidebarNavLevel2,
  type SidebarNavItem,
} from "@/components/pixel";
import type { SidebarNavSection } from "@/components/pixel/patterns/SidebarNavLevel2";
import { MENU, HR_MENU, ORDERS_MENU, filterMenu, type MenuNode } from "./nav-menu";
import { OrderShiftSidebar } from "@/components/orders/order-shift-sidebar";
import { APPS, ProductSwitcher, type AppKey } from "./product-switcher";
import { PageTitleActionsHost } from "./page-title-actions";
import { migratedTitle } from "./migrated-routes";

/*
 * The back-office shell: Pixel's BaseLayout with the ERP header (HeaderBar on
 * background.header), the level-1 nav for the current app, a level-2 panel for
 * a menu item that owns sub-pages, and the page title bar above the stage.
 * Menus and permission filtering come from app-sidebar.tsx.
 *
 * Narrow screens: the library hides the level-2 panel at ≤900px and turns
 * level 1 into the icon rail at ≤720px, so there a parent item opens its
 * submenu in a Pixel Drawer instead.
 */

const PANEL_HIDDEN_QUERY = "(max-width: 900px)";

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

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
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
  const apps = APPS.filter((a) => a.key !== "hr" || canHr);
  const raw = app === "orders" ? ORDERS_MENU : app === "hr" ? HR_MENU : MENU;
  const menu = filterMenu(raw, permissions);
  const current = activeHref(pathname, menu);
  const activeNode = menu.find((n) => current !== undefined && leaves(n).includes(current));
  const panelHiddenByWidth = useMediaQuery(PANEL_HIDDEN_QUERY);

  // Which parent's submenu the level-2 panel shows. Follows the route, but a
  // click on another parent previews its submenu without navigating.
  const [picked, setPicked] = useState<{ path: string; label: string } | null>(null);
  const openLabel = picked?.path === pathname ? picked.label : activeNode?.label;
  const openNode = menu.find((n) => n.label === openLabel && n.children);
  const [panelHidden, setPanelHidden] = useState(false);
  const [railOnly, setRailOnly] = useState(false);
  const [drawerNode, setDrawerNode] = useState<string | null>(null);
  const drawerMenu = menu.find((n) => n.label === drawerNode && n.children);

  const [actionsHost, setActionsHost] = useState<HTMLElement | null>(null);
  const title = migratedTitle(pathname);

  const items: SidebarNavItem[] = menu.map((node) => ({
    id: node.label,
    label: node.label,
    icon: node.icon,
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
    if (!node.children) {
      router.push(node.href);
    } else if (panelHiddenByWidth) {
      setDrawerNode(label);
    } else {
      setPicked({ path: pathname, label });
      setPanelHidden(false);
    }
  };

  const shift = app === "orders" ? <OrderShiftSidebar /> : null;
  // In the level-2 panel the shift sits in its own titled section (the
  // library only renders a section's `after` content under a title).
  const panelSections = (node: MenuNode): SidebarNavSection[] => [
    ...sectionsFor(node),
    ...(app === "orders"
      ? [{ id: "shift", title: "Shift", items: [], after: <OrderShiftSidebar showTitle={false} /> }]
      : []),
  ];
  const hasPanel = !!openNode && !panelHidden;

  return (
    <div style={{ height: "100dvh" }}>
      <BaseLayout
        header={
          <HeaderBar
            leading={<ProductSwitcher active={app} apps={apps} />}
            logoSrc="/machimoto-logotype-inverse.svg"
            logoAlt="Machimoto"
            userSlot={userSlot}
          />
        }
        sidebarLevel1={
          <SidebarNavLevel1
            groups={[items]}
            activeId={(openNode ?? activeNode)?.label}
            collapsed={openNode ? true : railOnly}
            showToggle
            toggleLabel={openNode ? (hasPanel ? "Hide submenu" : "Show submenu") : undefined}
            onToggle={() => (openNode ? setPanelHidden((h) => !h) : setRailOnly((r) => !r))}
            onSelect={select}
            getHref={(id) => menu.find((n) => n.label === id)?.href}
            footer={
              !openNode && !railOnly && shift ? (
                // The library leaves .pxl-nav1__footer unstyled; align it with the items.
                <div style={{ padding: "var(--mp-spacing-3) var(--mp-spacing-2)" }}>{shift}</div>
              ) : undefined
            }
          />
        }
        sidebarLevel2={
          hasPanel && openNode ? (
            <SidebarNavLevel2
              title={openNode.label}
              items={[]}
              sections={panelSections(openNode)}
              activeId={current}
              onSelect={(href) => router.push(href)}
              getHref={(href) => href}
            />
          ) : undefined
        }
        pageTitle={
          title ? (
            <PageTitle
              title={title}
              actions={<span className="pxl-pagetitle__actions-host" ref={setActionsHost} />}
            />
          ) : undefined
        }
      >
        <PageTitleActionsHost value={actionsHost}>
          {banner}
          {children}
        </PageTitleActionsHost>
      </BaseLayout>

      <Drawer
        isOpen={!!drawerMenu}
        onClose={() => setDrawerNode(null)}
        size="sm"
        aria-labelledby="nav-drawer-title"
      >
        {drawerMenu ? (
          <>
            <DrawerHeader id="nav-drawer-title">
              {drawerMenu.label}
              <DrawerCloseButton onClose={() => setDrawerNode(null)} />
            </DrawerHeader>
            <DrawerBody>
              <SidebarNavLevel2
                title=""
                items={[]}
                sections={panelSections(drawerMenu)}
                activeId={current}
                onSelect={(href) => {
                  setDrawerNode(null);
                  router.push(href);
                }}
                getHref={(href) => href}
              />
            </DrawerBody>
          </>
        ) : null}
      </Drawer>
    </div>
  );
}
