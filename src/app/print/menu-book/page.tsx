import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { itemPerms } from "@/lib/permissions";
import { MenuBook } from "@/components/menu-book/menu-book";
import { PrintOnLoad } from "@/components/menu-book/toolbar";
import { menuBookOptions } from "@/components/menu-book/themes";
import { getMenuBookTheme } from "@/app/actions/business-settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu book" };

/**
 * The menu book on its own, outside the app shell, so the printed PDF holds
 * only the book. Opened from Menu book's Save as PDF (?print=1 opens the
 * print dialog once the photos are in).
 */
export default async function MenuBookPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ size?: string; photos?: string; print?: string }>;
}) {
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!itemPerms(profile, "product").view) redirect("/inventory/products");
  const theme = await getMenuBookTheme();
  return <MenuBook {...menuBookOptions(sp, theme)} tenantId={profile.tenant_id} before={<PrintOnLoad auto={sp.print === "1"} />} />;
}
