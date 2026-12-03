/** The back office's apps, switched from the product rail left of the level-1 nav. */
export type AppKey = "orders" | "store" | "hr" | "platform";

export const APPS: { key: AppKey; label: string; href: string; hidden?: boolean }[] = [
  // Hidden for now (owner, 2026-12-03): not in the rail; its pages still open by URL.
  { key: "orders", label: "Orders", href: "/orders", hidden: true },
  { key: "store", label: "Store", href: "/inventory/products" },
  { key: "hr", label: "HR", href: "/hr/crew" },
  // Only for platform admins (the operator), across every tenant.
  { key: "platform", label: "Admin", href: "/platform/tenants" },
];

/** Pixel icon base name per app (outline idle, fill active), or a file path. */
export const APP_ICON: Record<AppKey, string> = {
  orders: "cart",
  store: "warehouse",
  hr: "employee",
  // The Superp mark: the operator's own console.
  platform: "/superp-mark.svg",
};
