import { can, canViewCost, P } from "@/lib/permissions";

type Profile = Parameters<typeof can>[0] & Parameters<typeof canViewCost>[0];

export type StoreReport = {
  label: string;
  href: string;
  description: string;
  /** Any one of these permissions opens it. */
  perms: (typeof P)[keyof typeof P][];
  /** It shows costs: also needs the cost permission. */
  cost?: boolean;
};

/** The Store reports, grouped as on the Reports page and in the menu. */
export const STORE_REPORTS: { title: string; reports: StoreReport[] }[] = [
  {
    title: "Sales",
    reports: [
      { label: "Sales summary", href: "/reports/sales", perms: [P.SALES_READ], description: "Net sales, discount, service charge, tax, payment methods and top products for a date range." },
      { label: "Sales trend", href: "/reports/trend", perms: [P.SALES_READ], description: "Net sales per day, week or month against the period before, and the best days of the week." },
      { label: "Sales by product", href: "/reports/products", perms: [P.SALES_READ], description: "The menu mix: quantity, revenue and share per product or variant, add-ons included." },
      { label: "Sales by category", href: "/reports/categories", perms: [P.SALES_READ], description: "Revenue and share per menu category, and how each moved against the period before." },
      { label: "Service charge", href: "/reports/service-charge", perms: [P.SALES_READ], description: "Service charge collected over a date range, by day." },
    ],
  },
  {
    title: "Menu and cost",
    reports: [
      { label: "Menu engineering", href: "/reports/menu-engineering", perms: [P.SALES_READ], cost: true, description: "Food cost and margin per product from its recipe, and which are stars, plowhorses, puzzles and dogs." },
    ],
  },
  {
    title: "Inventory and purchasing",
    reports: [
      { label: "Purchases", href: "/reports/purchases", perms: [P.PURCHASING_READ], cost: true, description: "Spend per supplier or per item over a date range." },
      { label: "Stock value", href: "/reports/stock-value", perms: [P.INGREDIENTS_READ], cost: true, description: "What the stock on hand is worth now, per item or per category." },
      { label: "Waste and stock variance", href: "/reports/stock-loss", perms: [P.STOCK_ADJUSTMENTS_READ, P.STOCK_COUNTS_READ], cost: true, description: "Stock taken out for waste, expiry and testing, and the differences found in stock counts, at cost." },
    ],
  },
];

export function canSeeReport(profile: Profile, r: StoreReport): boolean {
  return r.perms.some((p) => can(profile, p)) && (!r.cost || canViewCost(profile));
}
