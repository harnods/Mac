import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P } from "@/lib/permissions";
import { Page } from "@/pixel";
import { ItemForm } from "@/components/inventory/item-form";
import { ITEM_TYPE_CONFIG } from "@/lib/item-types";

export const dynamic = "force-dynamic";

export default async function NewPrepItemPage() {
  const config = ITEM_TYPE_CONFIG["prep-items"];

  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, P.PREP_ITEMS_CREATE)) redirect("/inventory/prep-items");

  const supabase = await createClient();
  const { data: units } = await supabase
    .from("units")
    .select("code")
    .order("is_system", { ascending: false })
    .order("code");

  return (
    <Page
      title={`New ${config.singular.toLowerCase()}`}
      breadcrumb={[{ label: config.label, href: "/inventory/prep-items" }]}
    >
      <ItemForm
        categories={[]}
        units={(units ?? []).map((u: { code: string }) => u.code)}
        itemTypeSlug="prep-items"
        hasCategories={config.hasCategories}
      />
    </Page>
  );
}
