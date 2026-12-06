"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ProductRail,
  Badge,
  BaseLayout,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  HeaderBar,
  SegmentedControl,
  SidebarNavLevel1,
  SidebarNavLevel2,
  type SidebarNavItem,
} from "@/pixel";
import type { SidebarNavSection } from "@/pixel/patterns/SidebarNavLevel2";
import { MENU, HR_MENU, ORDERS_MENU, PLATFORM_MENU, filterMenu, opensNewTab, type MenuNode } from "./nav-menu";
import { OrderShiftSidebar } from "@/components/orders/order-shift-sidebar";
import { APPS, APP_ICON, type AppKey } from "./apps";
import { LifeBuoy } from "@/pixel/icons";

/*
 * The back-office shell: Pixel's BaseLayout with the ERP header (HeaderBar on
 * background.header), the level-1 nav for the current app, a level-2 panel for
 * a menu item that owns sub-pages, and the page title bar above the stage.
 * Menus and permission filtering come from app-sidebar.tsx.
 *
 * Narrow screens: at ≤900px the level-2 panel is hidden and level 1 is the
 * icon rail (src/pixel/responsive.css), so a parent item opens its submenu in
 * a Pixel Drawer instead. At ≤720px (phones) the product rail and level 1 go
 * too: a menu button in the header opens the whole menu, apps included, in
 * the drawer.
 */

const PANEL_HIDDEN_QUERY = "(max-width: 900px)";
const PHONE_QUERY = "(max-width: 720px)";
const MENU_ICON = "url(/pixel-icons/text-editor-align-justify.svg)";

function appFor(pathname: string): AppKey {
  if (pathname.startsWith("/orders")) return "orders";
  if (pathname.startsWith("/hr")) return "hr";
  if (pathname.startsWith("/platform")) return "platform";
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

/** Every route a menu item answers to: its href plus its `also` routes. */
function routes(menu: MenuNode[]): { href: string; route: string }[] {
  return menu.flatMap((n) =>
    !n.children
      ? [{ href: n.href, route: n.href }]
      : n.children.flatMap((c) =>
          c === "divider" || "heading" in c
            ? []
            : [c.href, ...(c.also ?? [])].map((route) => ({ href: c.href, route })),
        ),
  );
}

/**
 * The menu href whose route the current path sits under, longest route first,
 * so /hr/settings/roles/x picks Roles and /hr/settings/users (an `also` route)
 * picks Roles & permissions too.
 */
function activeHref(pathname: string, menu: MenuNode[]): string | undefined {
  return routes(menu)
    .filter((r) => isLeafActive(pathname, r.route))
    .sort((a, b) => b.route.length - a.route.length)[0]?.href;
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

/**
 * The whole menu as level-2 sections, for the phone drawer: top-level leaves
 * run together untitled, each parent becomes a section titled with its label.
 */
function allSections(menu: MenuNode[]): SidebarNavSection[] {
  const out: SidebarNavSection[] = [];
  let loose: SidebarNavSection = { id: "top0", title: "", items: [] };
  for (const node of menu) {
    if (!node.children) {
      loose.items.push({ id: node.href, label: node.label });
      continue;
    }
    if (loose.items.length) out.push(loose);
    loose = { id: `top${out.length + 1}`, title: "", items: [] };
    sectionsFor(node).forEach((sec, i) =>
      out.push({ ...sec, id: `${node.label}-${sec.id}`, title: i === 0 ? sec.title || node.label : sec.title }),
    );
  }
  if (loose.items.length) out.push(loose);
  return out;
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
  modules,
  isPlatformAdmin = false,
  permissions,
  pendingOvertime,
  userSlot,
  banner,
  logoUrl,
  businessName,
  children,
}: {
  canHr: boolean;
  /** Modules the tenant has on (lib/modules). */
  modules: string[];
  /** Shows the Platform app (every tenant, module switches). */
  isPlatformAdmin?: boolean;
  permissions: string[];
  pendingOvertime: number;
  userSlot: ReactNode;
  banner?: ReactNode;
  /** The logo uploaded in General settings; the Superp logo when there is none. */
  logoUrl?: string | null;
  businessName?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  // The menu book is a printable page outside the shell: it opens in a new tab.
  const go = (href: string) => (opensNewTab(MENU, href) ? window.open(href, "_blank", "noopener") : router.push(href));
  const app = appFor(pathname);
  const apps = APPS.filter(
    (a) =>
      !a.hidden &&
      (a.key === "platform" ? isPlatformAdmin : a.key === "hr" ? canHr : modules.includes(a.key)),
  );
  const raw = app === "orders" ? ORDERS_MENU : app === "hr" ? HR_MENU : app === "platform" ? PLATFORM_MENU : MENU;
  const menu = filterMenu(raw, permissions, modules);
  const current = activeHref(pathname, menu);
  const activeNode = menu.find((n) => current !== undefined && leaves(n).includes(current));
  const panelHiddenByWidth = useMediaQuery(PANEL_HIDDEN_QUERY);
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(false);

  // Which parent's submenu the level-2 panel shows. Follows the route, but a
  // click on another parent previews its submenu without navigating. The
  // preview is dropped on a plain page click or an app click (see select and
  // ProductRail), so it never comes back stale on the same page.
  const [picked, setPicked] = useState<{ path: string; label: string } | null>(null);
  const openLabel = picked?.path === pathname ? picked.label : activeNode?.label;
  const openNode = menu.find((n) => n.label === openLabel && n.children);
  const [panelHidden, setPanelHidden] = useState(false);
  const [railOnly, setRailOnly] = useState(false);
  const [drawerNode, setDrawerNode] = useState<string | null>(null);
  const drawerMenu = menu.find((n) => n.label === drawerNode && n.children);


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
      // A plain page: drop any submenu preview, even when it's the page we're on.
      setPicked(null);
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
            logoSrc={logoUrl || "/superp-logo-inverse.svg"}
            logoAlt={logoUrl ? businessName || "Logo" : "Superp"}
            logoWhite={!!logoUrl && /\.svg($|\?)/i.test(logoUrl)}
            userSlot={userSlot}
            actionsSlot={
              <>
              <a
                href="/help-center"
                target="_blank"
                rel="noopener"
                className="pxl-headerbar__icon-btn"
                aria-label="Help center"
                title="Help center"
              >
                <LifeBuoy size={20} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="pxl-headerbar__icon-btn shell-menu-btn"
                aria-label="Menu"
                aria-expanded={phoneMenuOpen}
                onClick={() => setPhoneMenuOpen(true)}
              >
                <span style={{ WebkitMaskImage: MENU_ICON, maskImage: MENU_ICON }} aria-hidden="true" />
              </button>
              </>
            }
          />
        }
        // The app switcher: a product rail left of the level-1 nav (erp-app ErpNavbarGroup).
        productRail={
          <ProductRail
            items={apps.map((a) => ({ ...a, icon: APP_ICON[a.key] }))}
            activeKey={app}
            // Opening an app starts from its own menu, not a submenu preview left open.
            onSelect={() => setPicked(null)}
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
              onSelect={(href) => go(href)}
              getHref={(href) => href}
            />
          ) : undefined
        }
        bare
      >
        {/* Every page renders the Page pattern (title bar + stage) itself; the
            banner sits above both. */}
        {banner && <div style={{ padding: "var(--mp-spacing-3) var(--mp-spacing-6) 0" }}>{banner}</div>}
        {children}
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
                  go(href);
                }}
                getHref={(href) => href}
              />
            </DrawerBody>
          </>
        ) : null}
      </Drawer>

      {/* Phones: the whole menu, apps first. */}
      <Drawer
        isOpen={isPhone && phoneMenuOpen}
        onClose={() => setPhoneMenuOpen(false)}
        size="sm"
        aria-labelledby="phone-menu-title"
      >
        <DrawerHeader id="phone-menu-title">
          Menu
          <DrawerCloseButton onClose={() => setPhoneMenuOpen(false)} />
        </DrawerHeader>
        <DrawerBody>
          {apps.length > 1 ? (
            <SegmentedControl
              name="shell-app"
              ariaLabel="App"
              className="shell-app-switch"
              options={apps.map((a) => ({ value: a.key, label: a.label }))}
              value={app}
              onChange={(key) => {
                const target = apps.find((a) => a.key === key);
                if (!target) return;
                setPhoneMenuOpen(false);
                router.push(target.href);
              }}
            />
          ) : null}
          <SidebarNavLevel2
            title="Menu"
            className="shell-phone-nav"
            items={[]}
            sections={[
              ...allSections(menu),
              ...(app === "orders"
                ? [{ id: "shift", title: "Shift", items: [], after: <OrderShiftSidebar showTitle={false} /> }]
                : []),
            ]}
            activeId={current}
            onSelect={(href) => {
              setPhoneMenuOpen(false);
              go(href);
            }}
            getHref={(href) => href}
          />
        </DrawerBody>
      </Drawer>
    </div>
  );
}
