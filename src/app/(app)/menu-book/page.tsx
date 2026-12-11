import { Suspense } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { itemPerms } from "@/lib/permissions";
import { EmptyState, Page } from "@/pixel";
import { MenuBook, loadMenuBook } from "@/components/menu-book/menu-book";
import { createClient } from "@/lib/supabase/server";
import { MenuBookControls, MenuBookSave, MenuBookShare } from "@/components/menu-book/toolbar";
import { menuBookOptions } from "@/components/menu-book/themes";
import { StoryCanvas } from "@/components/menu-book/story-canvas";
import { getMenuBookTheme, getMenuSharing } from "@/app/actions/business-settings";

export const dynamic = "force-dynamic";

/**
 * Menu book in the app: the tenant's one menu, in its theme (admins change it
 * here, saved for the tenant), as two variants, with photos or text only; the
 * Story theme is customised here on a canvas (admins);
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
  const [o, data, sharing] = await Promise.all([
    getMenuBookTheme().then(async (theme) => menuBookOptions(await searchParams, theme)),
    createClient().then((c) => loadMenuBook(c, profile.tenant_id)),
    getMenuSharing(),
  ]);
  const controls = (
    <Suspense fallback={null}>
      <MenuBookControls {...o} canChangeTheme={profile.role === "admin"} />
    </Suspense>
  );
  return (
    <Page
      title="Menu book"
      actions={
        <>
          <MenuBookShare isPublic={sharing.isPublic} photos={sharing.photos} slug={sharing.slug} canChange={profile.role === "admin"} />
          <MenuBookSave {...o} />
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
        {o.theme === "story" ? (
          <StoryCanvas data={data} story={data.story} photos={o.photos} canEdit={profile.role === "admin"} controls={controls} />
        ) : (
          <>
            {controls}
            <MenuBook {...o} data={data} preview />
          </>
        )}
      </div>
    </Page>
  );
}
