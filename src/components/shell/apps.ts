/** The back office's apps, switched from the product rail left of the level-1 nav. */
export type AppKey = "orders" | "store" | "hr";

export const APPS: { key: AppKey; label: string; href: string }[] = [
  { key: "orders", label: "Orders", href: "/orders" },
  { key: "store", label: "Store", href: "/inventory/ingredients" },
  { key: "hr", label: "HR", href: "/hr/crew" },
];

/** Pixel icon base name per app (outline idle, fill active). */
export const APP_ICON: Record<AppKey, string> = {
  orders: "cart",
  store: "warehouse",
  hr: "employee",
};
