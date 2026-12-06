import "server-only";
import { cache } from "react";
import { rawServiceClient } from "@/lib/supabase/tenant";
import { tenantAdminFor } from "@/lib/tenant";
import { loadMenuBook } from "@/components/menu-book/menu-book";
import { MENU_BOOK_THEMES, type MenuBookTheme } from "@/components/menu-book/themes";

/**
 * The public menu of the tenant with this slug, or null when there's no such
 * tenant or its admin hasn't turned the public link on. `photos`: the variant
 * the admin picked (customers get no choice). Read with a service
 * client pinned to that tenant (no one is signed in).
 */
export const loadPublicMenu = cache(async (slug: string) => {
  const { data: tenant } = await rawServiceClient().from("tenants").select("id").eq("slug", slug).maybeSingle();
  if (!tenant) return null;
  const db = tenantAdminFor(tenant.id as string);
  const { data: settings } = await db.from("business_settings").select("menu_public, menu_public_photos, menu_book_theme").eq("id", 1).maybeSingle();
  const s = settings as { menu_public?: boolean; menu_public_photos?: boolean; menu_book_theme?: string } | null;
  if (!s?.menu_public) return null;
  const theme: MenuBookTheme = MENU_BOOK_THEMES.some((t) => t.value === s.menu_book_theme) ? (s.menu_book_theme as MenuBookTheme) : "classic";
  const data = await loadMenuBook(db, tenant.id as string);
  return { theme, photos: s.menu_public_photos ?? true, data };
});
