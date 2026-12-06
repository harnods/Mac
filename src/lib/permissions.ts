// Permission key constants — use these everywhere instead of bare strings
// Permission key constants — use these everywhere instead of bare strings.
// Most modules have View plus separate Add (create) / Edit / Delete keys.
// Edit and Delete imply View (see IMPLIES_VIEW); Add alone does not, so a role
// can record entries it can't browse.
export const P = {
  INGREDIENTS_READ: 'ingredients:read',
  INGREDIENTS_CREATE: 'ingredients:create',
  INGREDIENTS_EDIT: 'ingredients:edit',
  INGREDIENTS_DELETE: 'ingredients:delete',
  ASSETS_READ: 'assets:read',
  ASSETS_CREATE: 'assets:create',
  ASSETS_EDIT: 'assets:edit',
  ASSETS_DELETE: 'assets:delete',
  PREP_ITEMS_READ: 'prep_items:read',
  PREP_ITEMS_CREATE: 'prep_items:create',
  PREP_ITEMS_EDIT: 'prep_items:edit',
  PREP_ITEMS_DELETE: 'prep_items:delete',
  PRODUCTS_READ: 'products:read',
  PRODUCTS_CREATE: 'products:create',
  PRODUCTS_EDIT: 'products:edit',
  PRODUCTS_DELETE: 'products:delete',
  CATEGORIES_READ: 'categories:read',
  CATEGORIES_CREATE: 'categories:create',
  CATEGORIES_EDIT: 'categories:edit',
  CATEGORIES_DELETE: 'categories:delete',
  UNITS_READ: 'units:read',
  UNITS_CREATE: 'units:create',
  UNITS_EDIT: 'units:edit',
  UNITS_DELETE: 'units:delete',
  LOCATIONS_READ: 'locations:read',
  LOCATIONS_CREATE: 'locations:create',
  LOCATIONS_EDIT: 'locations:edit',
  LOCATIONS_DELETE: 'locations:delete',
  STOCK_ADJUSTMENTS_READ: 'stock_adjustments:read',
  STOCK_ADJUSTMENTS_CREATE: 'stock_adjustments:create',
  STOCK_COUNTS_READ: 'stock_counts:read',
  STOCK_COUNTS_CREATE: 'stock_counts:create',
  STOCK_COUNTS_EDIT: 'stock_counts:edit',
  STOCK_COUNTS_DELETE: 'stock_counts:delete',
  DAILY_STOCK_COUNTS_READ: 'daily_stock_counts:read',
  DAILY_STOCK_COUNTS_CREATE: 'daily_stock_counts:create',
  DAILY_STOCK_COUNTS_EDIT: 'daily_stock_counts:edit',
  DAILY_STOCK_COUNTS_DELETE: 'daily_stock_counts:delete',
  RECIPES_READ: 'recipes:read',
  RECIPES_CREATE: 'recipes:create',
  RECIPES_EDIT: 'recipes:edit',
  RECIPES_DELETE: 'recipes:delete',
  PREP_ORDERS_READ: 'prep_orders:read',
  PREP_ORDERS_CREATE: 'prep_orders:create',
  PREP_ORDERS_CANCEL: 'prep_orders:cancel',
  PREP_ORDERS_COMPLETE: 'prep_orders:complete',
  SALES_READ: 'sales:read',
  SALES_CREATE: 'sales:create',
  SALES_EDIT: 'sales:edit',
  SALES_DELETE: 'sales:delete',
  BOOKINGS_READ: 'bookings:read',
  BOOKINGS_CREATE: 'bookings:create',
  BOOKINGS_EDIT: 'bookings:edit',
  BOOKINGS_DELETE: 'bookings:delete',
  PURCHASING_READ: 'purchasing:read',
  PURCHASING_REQUEST: 'purchasing:request',
  PURCHASING_PURCHASE: 'purchasing:purchase',
  PURCHASING_APPROVE: 'purchasing:approve',
  EMPLOYEES_READ: 'employees:read',
  EMPLOYEES_CREATE: 'employees:create',
  EMPLOYEES_EDIT: 'employees:edit',
  EMPLOYEES_DELETE: 'employees:delete',
  EMPLOYEES_ACCESS: 'employees:access',
  EMPLOYEES_COMPENSATION: 'employees:compensation',
  SETTINGS_ROLES: 'settings:roles',
} as const;

export type PermissionKey = typeof P[keyof typeof P];

// The built-in super-admin role. It always holds every permission (including
// ones added in future) and its permission set can't be edited or unchecked.
export const ADMIN_ROLE_NAME = 'admin';

/** The default password crew accounts are reset to. */
export const DEFAULT_CREW_PASSWORD = 'crew-2026';
export const ALL_PERMISSION_KEYS: PermissionKey[] = Object.values(P);

/** Whether a role name is the all-access admin role. */
export function isSuperRole(roleName: string | null | undefined): boolean {
  return roleName === ADMIN_ROLE_NAME;
}

/**
 * Human-facing label for a role. The built-in admin role keeps the stable
 * internal identifier `admin` (referenced by RLS policies and grant flows) but
 * is shown to users as "Super admin".
 */
export function roleLabel(roleName: string | null | undefined): string {
  if (!roleName) return "—";
  if (isSuperRole(roleName)) return "Super admin";
  if (roleName === "crew") return "Crew";
  return roleName;
}

/** The Add / Edit / Delete actions a module has (columns on the role page). */
export type CrudAction = 'create' | 'edit' | 'delete';

// Groups for the settings UI. `crud`: which of Add / Edit / Delete the module
// has; `other`: its extra keys (shown in the Other column).
export const PERMISSION_MODULES: readonly {
  module: string;
  label: string;
  crud: readonly CrudAction[];
  other: readonly PermissionKey[];
}[] = [
  { module: 'ingredients',        label: 'Ingredients',       crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'assets',             label: 'Assets',            crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'prep_items',         label: 'Prep items',        crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'products',           label: 'Products',          crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'categories',         label: 'Categories',        crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'units',              label: 'Units',             crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'locations',          label: 'Stations',          crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'stock_adjustments',  label: 'Stock adjustments', crud: ['create'], other: [] },
  { module: 'stock_counts',       label: 'Stock counts',      crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'daily_stock_counts', label: 'Daily count', crud: ['create', 'edit', 'delete'], other: [] },
  // Station limits (recipes:<station code>) are added per station by withStationPermissions().
  { module: 'recipes',     label: 'Recipes',     crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'prep_orders', label: 'Prep orders', crud: ['create'], other: [P.PREP_ORDERS_CANCEL, P.PREP_ORDERS_COMPLETE] },
  { module: 'sales',       label: 'Sales',       crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'bookings',    label: 'Bookings',    crud: ['create', 'edit', 'delete'], other: [] },
  { module: 'purchasing',  label: 'Purchasing',  crud: [], other: [P.PURCHASING_REQUEST, P.PURCHASING_PURCHASE, P.PURCHASING_APPROVE] },
  { module: 'employees',   label: 'Employees',   crud: ['create', 'edit', 'delete'], other: [P.EMPLOYEES_ACCESS, P.EMPLOYEES_COMPENSATION] },
  { module: 'settings',    label: 'Settings',    crud: [], other: [P.SETTINGS_ROLES] },
];

/** Modules with a View key (all but Settings). */
const NO_VIEW_MODULES = new Set(['settings']);
export function hasViewKey(module: string): boolean {
  return !NO_VIEW_MODULES.has(module);
}

/**
 * Keys that can't be used without seeing the data, so they imply the module's
 * View: editing, deleting and acting on existing records. Add (create) and
 * purchasing's request/purchase don't — a role can record entries it can't
 * browse. The station limits are filters, not actions.
 */
const IMPLIES_VIEW_ACTIONS = new Set(['edit', 'delete', 'cancel', 'complete', 'approve', 'access', 'compensation']);
export function impliesView(key: string): boolean {
  return IMPLIES_VIEW_ACTIONS.has(key.split(':')[1] ?? '');
}

/** The keys plus the View key each Edit / Delete / … key implies. */
export function withImpliedView(keys: string[]): string[] {
  const out = new Set(keys);
  for (const k of keys) {
    const mod = k.split(':')[0];
    if (impliesView(k) && hasViewKey(mod)) out.add(`${mod}:read`);
  }
  return [...out];
}

/**
 * The permission modules grouped by product (the app switcher's Orders / Store
 * / HR), for the role page. Sales sits under Orders: it also governs online
 * orders, sales reports and payment methods.
 */
export const PERMISSION_PRODUCTS = [
  { product: 'orders', label: 'Orders', modules: ['sales'] },
  {
    product: 'store',
    label: 'Store',
    modules: [
      'ingredients', 'assets', 'prep_items', 'products', 'categories', 'units', 'locations',
      'stock_adjustments', 'stock_counts', 'daily_stock_counts', 'recipes', 'prep_orders', 'purchasing',
    ],
  },
  { product: 'hr', label: 'HR', modules: ['employees', 'settings'] },
] as const;

/** Labels for the keys shown in the Other column. */
export const PERMISSION_LABELS: Partial<Record<PermissionKey, string>> = {
  'prep_orders:cancel':     'Cancel',
  'prep_orders:complete':   'Complete (triggers stock)',
  'purchasing:request':     'Create requests',
  'purchasing:purchase':    'Record purchases',
  'purchasing:approve':     'Approve / reject',
  'employees:access':       'Grant / revoke login',
  'employees:compensation': 'View compensation (salary)',
  'settings:roles':         'Manage roles',
};

/** True if the profile has the given permission. Safe with null profile. */
export function can(
  profile: { permissions: string[] } | null | undefined,
  key: PermissionKey,
): boolean {
  return !!profile && profile.permissions.includes(key);
}

type PermProfile = { permissions: string[] } | null | undefined;

/**
 * What a profile may do in a module: View, Add, Edit, Delete. `open` = the
 * module's pages can be opened (View or Add); without View the list shows a
 * "no permission to view" empty state but keeps its Add button.
 */
export function modulePerms(profile: PermProfile, module: string) {
  const has = (a: string) => !!profile && profile.permissions.includes(`${module}:${a}`);
  const view = has('read');
  const create = has('create');
  return { view, create, edit: has('edit'), delete: has('delete'), open: view || create };
}

/**
 * Each inventory item type has its own View/Manage permission. `dbType` is the
 * item's `type` column ('ingredient' | 'supply' | 'prep_item' | 'product').
 * ('supply' surfaces to users as "Assets".)
 */
/**
 * Linking suppliers to ingredients is allowed from the ingredient side
 * (ingredients:write) or the purchasing side (anyone who can request/purchase).
 * Mirrors the RLS policy on public.item_suppliers.
 */
export function canManageItemSuppliers(profile: { permissions: string[] } | null | undefined): boolean {
  return can(profile, P.INGREDIENTS_EDIT) || can(profile, P.PURCHASING_PURCHASE) || can(profile, P.PURCHASING_REQUEST);
}

/** The permission module of an inventory item `type` ('supply' → assets). */
export function itemModule(dbType?: string | null): 'assets' | 'prep_items' | 'products' | 'ingredients' {
  switch (dbType) {
    case 'supply':    return 'assets';
    case 'prep_item': return 'prep_items';
    case 'product':   return 'products';
    default:          return 'ingredients';
  }
}
/** View / Add / Edit / Delete for an inventory item type. */
export function itemPerms(profile: PermProfile, dbType?: string | null) {
  return modulePerms(profile, itemModule(dbType));
}

export function itemReadPermission(dbType?: string | null): PermissionKey {
  switch (dbType) {
    case 'supply':    return P.ASSETS_READ;
    case 'prep_item': return P.PREP_ITEMS_READ;
    case 'product':   return P.PRODUCTS_READ;
    default:          return P.INGREDIENTS_READ;
  }
}
export function canReadItemType(
  profile: { permissions: string[] } | null | undefined,
  dbType: string | null | undefined,
): boolean {
  return can(profile, itemReadPermission(dbType));
}

// Accounts temporarily denied access to the HR module (regardless of role).
export const HR_BLOCKED_EMAILS = ["ian@machimoto.local"];

/** Whether a profile may access the HR module. */
export function canAccessHr(
  profile: { email: string; is_owner: boolean; permissions: string[]; modules?: string[] } | null | undefined,
): boolean {
  if (!profile) return false;
  // The tenant must have the HR app at all.
  if (profile.modules && !profile.modules.includes("hr")) return false; // see lib/modules
  if (HR_BLOCKED_EMAILS.includes(profile.email)) return false;
  return !!profile.is_owner || can(profile, P.EMPLOYEES_READ) || can(profile, P.EMPLOYEES_CREATE);
}

/**
 * Whether a profile may view cost / COGS / margin information anywhere in the
 * app. Cost is confidential and restricted to the built-in Super admin role
 * across every module (inventory costs, recipe COGS, recorded purchase prices).
 * Note: this is intentionally role-based, not a grantable permission key —
 * cost visibility can't be delegated to other roles.
 */
export function canViewCost(
  profile: { role?: string | null } | null | undefined,
): boolean {
  return isSuperRole(profile?.role);
}

/** A station code (Settings > Stations); `recipes:<code>` limits a role to it. */
export type RecipeStationKey = string;

const RECIPE_ACTIONS = new Set(['read', 'view', 'write', 'create', 'edit', 'delete', 'open']);

/** The station codes a permission list limits recipes to (recipes:<code>). */
function stationLimits(permissions: string[]): string[] {
  return permissions
    .filter((k) => k.startsWith('recipes:'))
    .map((k) => k.slice('recipes:'.length))
    .filter((c) => !RECIPE_ACTIONS.has(c));
}

/**
 * Which recipe stations a profile is limited to.
 * `null` means no limit — all recipes are visible: the owner, the super admin
 * role, and any role that grants no station limit. Granting `recipes:<code>`
 * for some stations scopes the role to those stations (plus recipes without a
 * station).
 */
export function allowedRecipeStations(
  profile: { is_owner?: boolean; role?: string | null; permissions: string[] } | null | undefined,
): RecipeStationKey[] | null {
  if (!profile) return [];
  if (profile.is_owner || isSuperRole(profile.role)) return null;
  const codes = stationLimits(profile.permissions);
  return codes.length ? codes : null;
}

/**
 * Whether a profile may access a recipe of the given station.
 * Recipes without a station (`station == null`) are visible to everyone.
 */
export function canAccessRecipeStation(
  profile: { is_owner?: boolean; role?: string | null; permissions: string[] } | null | undefined,
  station: string | null,
): boolean {
  const allowed = allowedRecipeStations(profile);
  if (allowed === null) return true;
  if (station == null) return true;
  return allowed.includes(station);
}

/** The permission modules with one "Limit to <station> recipes" key per station. */
export function withStationPermissions(stations: { code: string; name: string }[]) {
  const modules = PERMISSION_MODULES.map((m) =>
    m.module === 'recipes' ? { ...m, other: stations.map((s) => `recipes:${s.code}` as PermissionKey) } : m,
  );
  const labels: Record<string, string> = { ...PERMISSION_LABELS };
  for (const s of stations) labels[`recipes:${s.code}`] = `Limit to ${s.name} recipes`;
  return { modules, labels };
}
