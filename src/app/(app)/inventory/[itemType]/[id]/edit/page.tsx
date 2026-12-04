import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { canViewCost, itemPerms } from "@/lib/permissions";
import { Page, type PageCrumb } from "@/pixel";
import { ItemForm } from "@/components/inventory/item-form";
import { ProductForm } from "@/components/inventory/product-form";
import { getProductFormData } from "@/app/actions/inventory";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug } from "@/lib/item-types";
import type { Category, Item } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ itemType: string; id: string }>;
}) {
  const { itemType, id } = await params;
  const config = ITEM_TYPE_CONFIG[itemType as ItemTypeSlug];
  if (!config) notFound();

  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!itemPerms(profile, config.dbType).edit) redirect(`/inventory/${itemType}/${id}`);

  const isProduct = config.dbType === "product";
  const editTitle = `Edit ${config.singular.toLowerCase()}`;
  const crumbs = (name: string): PageCrumb[] => [
    { label: config.label, href: `/inventory/${itemType}` },
    { label: name, href: `/inventory/${itemType}/${id}` },
  ];

  if (isProduct) {
    const productFormData = await getProductFormData(id);
    if (!productFormData || !productFormData.item) notFound();

    return (
      <Page title={editTitle} breadcrumb={crumbs(productFormData.item.name)}>
        <ProductForm
          categories={productFormData.categories}
          units={productFormData.units}
          products={productFormData.products}
          stations={productFormData.stations}
          item={productFormData.item}
          setProducts={productFormData.setProducts}
          addonProducts={productFormData.addonProducts}
          attributeNames={productFormData.attributeNames}
          options={productFormData.options}
          variants={productFormData.variants}
          unitLocked={productFormData.unitLocked}
        />
      </Page>
    );
  }

  const supabase = await createClient();
  const [{ data: item }, { data: categories }, { data: units }, { data: locations }, ...txResults] = await Promise.all([
    supabase.from("items").select("*").eq("id", id).eq("type", config.dbType).maybeSingle(),
    config.hasCategories
      ? supabase.from("categories").select("id,name").eq("type", config.dbType).order("name")
      : Promise.resolve({ data: [] }),
    supabase.from("units").select("code").order("is_system", { ascending: false }).order("code"),
    config.dbType === "supply"
      ? supabase.from("stations").select("id,name").order("name")
      : Promise.resolve({ data: [] }),
    supabase.from("purchase_items").select("id", { count: "exact", head: true }).eq("item_id", id),
    supabase.from("purchase_request_items").select("id", { count: "exact", head: true }).eq("item_id", id),
    supabase.from("recipe_items").select("id", { count: "exact", head: true }).eq("item_id", id),
  ]);

  if (!item) notFound();

  const unitLocked = txResults.some((r) => (r.count ?? 0) > 0);
  const viewCost = canViewCost(profile);
  // Don't ship the stored cost to a client that can't view it.
  const itemForForm = viewCost
    ? (item as Item)
    : { ...(item as Item), default_purchase_cost: null, default_purchase_cost_unit: null };

  return (
    <Page title={editTitle} breadcrumb={crumbs((item as Item).name)}>
      <ItemForm
        item={itemForForm}
        categories={(categories ?? []) as Category[]}
        units={(units ?? []).map((u: { code: string }) => u.code)}
        locations={(locations ?? []) as { id: string; name: string }[]}
        itemTypeSlug={itemType as ItemTypeSlug}
        hasCategories={config.hasCategories}
        unitLocked={unitLocked}
        canViewCost={viewCost}
      />
    </Page>
  );
}
