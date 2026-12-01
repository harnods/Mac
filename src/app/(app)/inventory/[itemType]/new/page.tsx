import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, canViewCost, itemWritePermission } from "@/lib/permissions";
import { Page } from "@/pixel";
import { ItemForm } from "@/components/inventory/item-form";
import { ProductForm } from "@/components/inventory/product-form";
import { getProductFormData } from "@/app/actions/inventory";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug } from "@/lib/item-types";
import type { Category } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function NewItemPage({
  params,
}: {
  params: Promise<{ itemType: string }>;
}) {
  const { itemType } = await params;
  const config = ITEM_TYPE_CONFIG[itemType as ItemTypeSlug];
  if (!config) notFound();

  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, itemWritePermission(config.dbType))) redirect(`/inventory/${itemType}`);

  const isProduct = config.dbType === "product";
  const productFormData = isProduct ? await getProductFormData() : null;
  if (isProduct && !productFormData) redirect(`/inventory/${itemType}`);

  const supabase = await createClient();
  const [{ data: categories }, { data: units }, { data: locations }] = isProduct
    ? [{ data: [] }, { data: [] }, { data: [] }]
    : await Promise.all([
        config.hasCategories
          ? supabase.from("categories").select("id,name").eq("type", config.dbType).order("name")
          : Promise.resolve({ data: [] }),
        supabase.from("units").select("code").order("is_system", { ascending: false }).order("code"),
        config.dbType === "supply"
          ? supabase.from("locations").select("id,name").order("name")
          : Promise.resolve({ data: [] }),
      ]);

  return (
    <Page
      title={`New ${config.singular.toLowerCase()}`}
      breadcrumb={[{ label: config.label, href: `/inventory/${itemType}` }]}
    >
    <div className="flex flex-col flex-1 gap-6 max-w-4xl">

      {isProduct && productFormData ? (
        <ProductForm
          categories={productFormData.categories}
          units={productFormData.units}
          products={productFormData.products}
        />
      ) : (
        <ItemForm
          categories={(categories ?? []) as Category[]}
          units={(units ?? []).map((u: { code: string }) => u.code)}
          locations={(locations ?? []) as { id: string; name: string }[]}
          itemTypeSlug={itemType as ItemTypeSlug}
          hasCategories={config.hasCategories}
          canViewCost={canViewCost(profile)}
        />
      )}
    </div>
    </Page>
  );
}
