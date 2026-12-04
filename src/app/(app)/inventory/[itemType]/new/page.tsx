import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { canViewCost, itemPerms } from "@/lib/permissions";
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
  if (!itemPerms(profile, config.dbType).create) redirect(`/inventory/${itemType}`);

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
          ? supabase.from("stations").select("id,name").order("name")
          : Promise.resolve({ data: [] }),
      ]);

  return (
    <Page
      title={`New ${config.singular.toLowerCase()}`}
      breadcrumb={[{ label: config.label, href: `/inventory/${itemType}` }]}
    >
      {isProduct && productFormData ? (
        <ProductForm
          categories={productFormData.categories}
          units={productFormData.units}
          products={productFormData.products}
          stations={productFormData.stations}
          attributeNames={productFormData.attributeNames}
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
    </Page>
  );
}
