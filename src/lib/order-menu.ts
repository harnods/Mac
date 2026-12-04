import { createServiceClient } from "@/lib/supabase/service";
import type { MenuCategory, MenuItem, MenuAddon } from "@/app/order/menu/menu-client";

type Row = {
  id: string;
  name: string;
  unit: string;
  sell_price: number | null;
  image_url: string | null;
  description: string | null;
  is_addon: boolean;
  categories: { name: string } | null;
};

/**
 * Public menu for the customer ordering flow: sellable products grouped by
 * category. Each product carries the add-ons set up for it (product_addons),
 * at that product's add-on price. `addons` lists every add-on offered anywhere.
 */
export async function loadMenu(): Promise<{ categories: MenuCategory[]; addons: MenuAddon[] }> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("items")
    .select("id, name, unit, sell_price, image_url, description, is_addon, categories(name)")
    // Only products are sold (prep items are made into products, owner 2026-12-04).
    .eq("type", "product")
    .eq("is_sellable", true)
    .is("deleted_at", null)
    // Draft products are never on the menu, whatever On menu says.
    .or("status.is.null,status.eq.active")
    .order("name");

  const rows = (data ?? []) as unknown as Row[];
  const addons: MenuAddon[] = [];
  // Add-ons don't need "On menu": they're offered through their product links.
  const { data: links } = await supabase
    .from("product_addons")
    .select("product_id, price, addon:items!product_addons_addon_id_fkey(id, name, is_addon, deleted_at, status)");
  const addonsFor = new Map<string, MenuAddon[]>();
  for (const l of (links ?? []) as unknown as {
    product_id: string;
    price: number;
    addon: { id: string; name: string; is_addon: boolean; deleted_at: string | null; status: string | null } | null;
  }[]) {
    const a = l.addon;
    if (!a || !a.is_addon || a.deleted_at || (a.status ?? "active") !== "active") continue;
    const list = addonsFor.get(l.product_id) ?? [];
    list.push({ id: a.id, name: a.name, price: Number(l.price) });
    addonsFor.set(l.product_id, list);
  }
  const byCategory = new Map<string, MenuItem[]>();

  for (const r of rows) {
    const price = Number(r.sell_price ?? 0);
    if (r.is_addon) {
      addons.push({ id: r.id, name: r.name, price });
      continue;
    }
    const cat = r.categories?.name ?? "Lainnya";
    const list = byCategory.get(cat) ?? [];
    const itemAddons = (addonsFor.get(r.id) ?? []).sort((x, y) => x.name.localeCompare(y.name));
    list.push({ id: r.id, name: r.name, unit: r.unit, price, imageUrl: r.image_url, description: r.description, addons: itemAddons });
    byCategory.set(cat, list);
  }

  const categories: MenuCategory[] = [...byCategory.entries()]
    .map(([name, items]) => ({ name, items }))
    .sort((a, b) => {
      if (a.name === "Lainnya") return 1;
      if (b.name === "Lainnya") return -1;
      return a.name.localeCompare(b.name);
    });

  return { categories, addons };
}
