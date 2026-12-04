import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P, allowedRecipeStations } from "@/lib/permissions";
import { Page } from "@/pixel";
import { RecipeForm, type RecipeTemplate } from "@/components/recipes/recipe-form";
import { getRecipeOutputs } from "@/lib/recipe-outputs-server";
import type { Item } from "@/lib/supabase/types";

import { getStations } from "@/lib/stations-server";

export const dynamic = "force-dynamic";

export default async function NewRecipePage({
  searchParams,
}: {
  searchParams: Promise<{ productId?: string; variantId?: string; type?: string }>;
}) {
  const { productId: initialProductId, variantId: initialVariantId, type: initialType } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, P.RECIPES_CREATE)) redirect("/recipes");

  const supabase = await createClient();
  const [{ data: items }, outputs, { data: unitsData }, { data: productRecipe }] = await Promise.all([
    supabase.from("items").select("id, name, unit, type").in("type", ["ingredient", "prep_item"]).is("deleted_at", null).order("name"),
    // Each item makes one recipe, and each variant one more of its own.
    getRecipeOutputs(supabase),
    supabase.from("units").select("code").order("is_system", { ascending: false }).order("code"),
    // A variant's recipe starts as a copy of the product's recipe.
    initialProductId && initialVariantId
      ? supabase
          .from("recipes")
          .select("id, yield_qty, station, weight_per_pcs, weight_unit, recipe_items(id, item_id, quantity, unit, item:items(id,name,unit), substitutes:recipe_item_substitutes(item_id, quantity, unit))")
          .eq("product_id", initialProductId)
          .is("variant_id", null)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const availableProducts = outputs.products;

  return (
    <Page title="New recipe" breadcrumb={[{ label: "Recipes", href: "/recipes" }]}>
      <RecipeForm
        items={(items ?? []) as Pick<Item, "id" | "name" | "unit" | "type">[]}
        products={availableProducts as Pick<Item, "id" | "name" | "unit" | "type">[]}
        units={(unitsData ?? []).map((u: { code: string }) => u.code)}
        initialProductId={initialProductId}
        initialVariantId={initialVariantId}
        variantChoices={outputs.variantChoices}
        template={productRecipe ? (productRecipe as unknown as RecipeTemplate) : undefined}
        initialRecipeType={initialType === "product" ? "product" : initialType === "wip" ? "wip" : undefined}
        stations={(await getStations()).filter((st) => { const a = allowedRecipeStations(profile); return !a || a.includes(st.code); })}
      />
    </Page>
  );
}
