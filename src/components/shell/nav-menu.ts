import { P, type PermissionKey } from "@/lib/permissions";
import { hasModule, type ModuleKey } from "@/lib/modules";

/*
 * The back-office menus (Orders, Store, HR) the Pixel shell renders. `icon` is
 * a Pixel icon base name: public/pixel-icons/{icon}-{outline|fill}.svg.
 * Leaves with `perm` are hidden from roles without that permission; items with
 * `module` are hidden from tenants that don't have that module on.
 */

/** `also`: other routes that belong to this item (e.g. a sibling tab's route). */
/** `newTab`: a page outside the shell (the printable menu book) opens in a new tab. */
type Leaf = { label: string; href: string; perm?: PermissionKey; module?: ModuleKey; also?: string[]; newTab?: boolean };
type Heading = { heading: string };
type Child = Leaf | "divider" | Heading;
export type MenuNode =
  | { label: string; icon: string; href: string; perm?: PermissionKey; module?: ModuleKey; children?: undefined }
  | { label: string; icon: string; href?: undefined; children: Child[] };

export const MENU: MenuNode[] = [
  // In the order of the work: set up the menu, buy, store and count, prep, sell, review.
  {
    label: "Menu",
    icon: "products",
    children: [
      { label: "Products", href: "/inventory/products", perm: P.PRODUCTS_READ },
      { label: "Recipes", href: "/recipes" },
      { label: "Menu book", href: "/menu-book", perm: P.PRODUCTS_READ, newTab: true },
    ],
  },
  {
    label: "Purchasing",
    icon: "cart",
    children: [
      { label: "Purchase requests", href: "/purchasing/requests" },
      { label: "Purchases", href: "/purchasing/purchases" },
      { label: "Suppliers", href: "/purchasing/suppliers" },
    ],
  },
  {
    label: "Inventory",
    icon: "warehouse",
    children: [
      { heading: "Items" },
      { label: "Ingredients", href: "/inventory/ingredients", perm: P.INGREDIENTS_READ },
      { label: "Prep items", href: "/inventory/prep-items", perm: P.PREP_ITEMS_READ },
      { label: "Assets", href: "/inventory/supplies", perm: P.ASSETS_READ },
      { heading: "Stock control" },
      { label: "Daily count", href: "/stock/daily-counts", perm: P.DAILY_STOCK_COUNTS_READ },
      { label: "Stock count", href: "/stock/counts", perm: P.STOCK_COUNTS_READ },
      { label: "Stock adjustments", href: "/stock/adjustments", perm: P.STOCK_ADJUSTMENTS_READ },
    ],
  },
  { label: "Prep orders", icon: "task-todo", href: "/prep-orders" },
  { label: "Sales", icon: "sales", href: "/sales" },
  {
    label: "Reports",
    icon: "reports",
    children: [
      { heading: "Sales" },
      { label: "Sales summary", href: "/reports/sales", perm: P.SALES_READ },
      { label: "Sales trend", href: "/reports/trend", perm: P.SALES_READ },
      { label: "Sales by product", href: "/reports/products", perm: P.SALES_READ },
      { label: "Sales by category", href: "/reports/categories", perm: P.SALES_READ },
      { label: "Service charge", href: "/reports/service-charge", perm: P.SALES_READ },
      { heading: "Menu and cost" },
      { label: "Menu engineering", href: "/reports/menu-engineering", perm: P.SALES_READ },
      { heading: "Inventory and purchasing" },
      { label: "Purchases", href: "/reports/purchases", perm: P.PURCHASING_READ },
      { label: "Stock value", href: "/reports/stock-value", perm: P.INGREDIENTS_READ },
      { label: "Waste and stock variance", href: "/reports/stock-loss", perm: P.STOCK_ADJUSTMENTS_READ },
    ],
  },
  {
    label: "Settings",
    icon: "settings",
    children: [
      { heading: "Store" },
      { label: "General", href: "/settings/general" },
      { label: "Stations", href: "/settings/stations", perm: P.LOCATIONS_READ },
      { label: "Payment methods", href: "/settings/payment-methods", perm: P.SALES_READ },
      { label: "Tables & QR", href: "/settings/tables", module: "orders" },
      { label: "Loyalty points", href: "/settings/loyalty", module: "orders" },
      { heading: "Catalog" },
      { label: "Product categories", href: "/settings/categories/products", perm: P.CATEGORIES_READ },
      { label: "Ingredient categories", href: "/settings/categories/ingredients", perm: P.CATEGORIES_READ },
      { label: "Asset categories", href: "/settings/categories/supplies", perm: P.CATEGORIES_READ },
      { label: "Units", href: "/settings/units", perm: P.UNITS_READ },
      { heading: "Inventory" },
      { label: "Daily count formula", href: "/settings/daily-stock-count", perm: P.DAILY_STOCK_COUNTS_READ },
      { heading: "Integrations" },
      { label: "Telegram", href: "/purchasing/telegram", perm: P.PURCHASING_PURCHASE, module: "telegram" },
    ],
  },
];

/** Menu links that open in a new tab (a printable page outside the shell). */
export function opensNewTab(menu: MenuNode[], href: string): boolean {
  return menu.some((n) => n.children?.some((c) => c !== "divider" && !("heading" in c) && c.href === href && c.newTab));
}

export const HR_MENU: MenuNode[] = [
  { label: "Crew", icon: "profile", href: "/hr/crew" },
  { label: "Attendance", icon: "time", href: "/hr/attendance" },
  { label: "Schedule", icon: "schedule", href: "/hr/schedule" },
  { label: "Overtime", icon: "time", href: "/hr/overtime" },
  { label: "Time off", icon: "calendar", href: "/hr/time-off", module: "time_off" },
  { label: "Payroll", icon: "wallet", href: "/hr/payroll" },
  { label: "Recruitment", icon: "id-card", href: "/hr/recruitment", module: "recruitment" },
  {
    label: "Reports",
    icon: "reports",
    children: [
      { label: "Turnover", href: "/hr/reports/turnover" },
      { label: "Attendance", href: "/hr/reports/attendance" },
    ],
  },
  {
    label: "Settings",
    icon: "settings",
    children: [
      { label: "Users", href: "/hr/settings/users" },
      { label: "Roles & permissions", href: "/hr/settings/roles" },
      "divider",
      { label: "Job positions", href: "/hr/job-positions" },
      { label: "Job levels", href: "/hr/job-levels" },
      { label: "Employment type", href: "/hr/employment-statuses" },
      { label: "Departments", href: "/hr/departments" },
      "divider",
      { label: "Shifts", href: "/hr/shifts" },
      { label: "Schedule patterns", href: "/hr/schedule-patterns" },
      { label: "Attendance", href: "/hr/attendance-settings" },
      { label: "Overtime", href: "/hr/overtime-settings" },
      { label: "Time off", href: "/hr/time-off-policies", module: "time_off" },
      "divider",
      { label: "Payroll", href: "/hr/payroll-settings" },
      { label: "Payroll components", href: "/hr/allowances" },
    ],
  },
];

export const ORDERS_MENU: MenuNode[] = [
  { label: "POS", icon: "cart", href: "/orders" },
  { label: "Online orders", icon: "globe", href: "/orders/online" },
  { label: "Pipeline", icon: "fulfillment", href: "/orders/pipeline" },
  { label: "Settings", icon: "settings", href: "/orders/settings" },
];

/** A View-gated leaf also shows for Add-only roles (the page lets them add). */
function allowedLeaf(perm: string | undefined, permissions: string[]) {
  if (!perm || permissions.includes(perm)) return true;
  return perm.endsWith(":read") && permissions.includes(perm.replace(/:read$/, ":create"));
}

/** Drop leading/trailing dividers, collapse consecutive ones, and drop a heading with no item left under it. */
function cleanChildren(children: Child[]): Child[] {
  const isBreak = (c: Child | undefined) => c === "divider" || (!!c && typeof c === "object" && "heading" in c);
  const kept = children.filter((c, i) => !(typeof c === "object" && "heading" in c) || (i + 1 < children.length && !isBreak(children[i + 1])));
  const out: Child[] = [];
  for (const c of kept) {
    if (c === "divider" && (out.length === 0 || out[out.length - 1] === "divider")) continue;
    out.push(c);
  }
  while (out.length && out[out.length - 1] === "divider") out.pop();
  return out;
}

/** The platform console: only for the operator of the installation. */
export const PLATFORM_MENU: MenuNode[] = [
  { label: "Tenants", icon: "globe", href: "/platform/tenants" },
  { label: "Users", icon: "profile", href: "/platform/users" },
];

/**
 * Hide leaves the role can't read or the tenant doesn't have; drop groups left
 * with no visible leaf.
 */
export function filterMenu(menu: MenuNode[], permissions: string[], modules: readonly string[]): MenuNode[] {
  const on = (m?: ModuleKey) => !m || hasModule(modules, m);
  const result: MenuNode[] = [];
  for (const node of menu) {
    if (node.children) {
      const kids = node.children.filter((c) =>
        c === "divider" || "heading" in c ? true : on(c.module) && allowedLeaf(c.perm, permissions),
      );
      const cleaned = cleanChildren(kids);
      if (cleaned.some((c) => c !== "divider" && !("heading" in c))) {
        result.push({ ...node, children: cleaned });
      }
    } else if (on(node.module) && allowedLeaf(node.perm, permissions)) {
      result.push(node);
    }
  }
  return result;
}
