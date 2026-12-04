/**
 * What a tenant can switch on. `tenants.modules` holds the keys that are on;
 * the platform console (/platform) toggles them. `requires`: the module only
 * works while that one is on too.
 */
export type ModuleKey = "store" | "hr" | "time_off" | "recruitment" | "telegram" | "orders";

export const MODULES: { key: ModuleKey; label: string; description: string; requires?: ModuleKey }[] = [
  { key: "store", label: "Store", description: "Products, recipes, inventory, purchasing and sales" },
  { key: "hr", label: "HR", description: "Crew, attendance, schedule, payroll and the crew app" },
  { key: "time_off", label: "Time off", description: "Leave policies, requests and balances, and time off in the crew app", requires: "hr" },
  { key: "recruitment", label: "Recruitment", description: "Public job application page and hiring pipeline", requires: "hr" },
  { key: "telegram", label: "Telegram purchasing", description: "Purchase requests through the Telegram bot", requires: "store" },
  { key: "orders", label: "Orders", description: "POS, online orders, tables and loyalty points" },
];

/** What a new tenant starts with. */
export const DEFAULT_MODULES: ModuleKey[] = ["store", "hr"];

export const isModuleKey = (key: string): key is ModuleKey => MODULES.some((m) => m.key === key);

/** Whether a module is on for a tenant, counting the module it depends on. */
export function hasModule(modules: readonly string[] | null | undefined, key: ModuleKey): boolean {
  if (!modules?.includes(key)) return false;
  const requires = MODULES.find((m) => m.key === key)?.requires;
  return requires ? modules.includes(requires) : true;
}
