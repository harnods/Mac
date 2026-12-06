import { Suspense } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { itemPerms } from "@/lib/permissions";
import { EmptyState, Page } from "@/pixel";
import { MenuBook } from "@/components/menu-book/menu-book";
import { MenuBookControls, MenuBookSave } from "@/components/menu-book/toolbar";
import { menuBookOptions } from "@/components/menu-book/themes";
import { getMenuBookTheme } from "@/app/actions/business-settings";

export const dynamic = "force-dynamic";

/**
 * Menu book in the app: the tenant's one menu, in its theme (admins change it
 * here, saved for the tenant), as two variants, with photos or text only;
 * Save as PDF opens the print page in a new tab.
 */
export default async function MenuBookPage({ searchParams }: { searchParams: Promise<{ photos?: string }> }) {
  const profile = await getCurrentProfile();
  if (!profile || !itemPerms(profile, "product").view) {
    return (
      <Page title="Menu book">
        <EmptyState title="No access" description="Your role can't view this page. Ask an admin for access." />
      </Page>
    );
  }
  const o = menuBookOptions(await searchParams, await getMenuBookTheme());
  return (
    <Page title="Menu book" actions={<MenuBookSave {...o} />}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        <Suspense fallback={null}>
          <MenuBookControls {...o} canChangeTheme={profile.role === "admin"} />
        </Suspense>
        <MenuBook {...o} preview tenantId={profile.tenant_id} />
      </div>
    </Page>
  );
}
