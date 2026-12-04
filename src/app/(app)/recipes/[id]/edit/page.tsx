import { getStations } from "@/lib/stations-server";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P, allowedRecipeStations, canAccessRecipeStation } from "@/lib/permissions";
import { Page } from "@/pixel";
import { RecipeForm } from "@/components/recipes/recipe-form";
import { getRecipeOutputs } from "@/lib/recipe-outputs-server";
import type { Item, Recipe, RecipeItemWithItem } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!can(profile, P.RECIPES_EDIT)) redirect(`/recipes/${id}`);

  const supabase = await createClient();

  const [{ data: recipe, error }, { data: items }, outputs, { data: unitsData }] = await Promise.all([
    supabase
      .from("recipes")
      .select("*, recipe_items(id, item_id, quantity, unit, item:items(id,name,unit), substitutes:recipe_item_substitutes(item_id, quantity, unit))")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("items").select("id, name, unit, type").in("type", ["ingredient", "prep_item"]).is("deleted_at", null).order("name"),
    // Each item makes one recipe, and each variant one more; this recipe's own output stays free.
    getRecipeOutputs(supabase, id),
    supabase.from("units").select("code").order("is_system", { ascending: false }).order("code"),
  ]);

  if (error || !recipe) notFound();
  if (!canAccessRecipeStation(profile, (recipe as Recipe).station)) notFound();
  const allowedStations = allowedRecipeStations(profile);

  const availableProducts = outputs.products;

  return (
    <Page
      title="Edit recipe"
      breadcrumb={[
        { label: "Recipes", href: "/recipes" },
        { label: (recipe as Recipe).name, href: `/recipes/${id}` },
      ]}
    >
      <RecipeForm
        items={(items ?? []) as Pick<Item, "id" | "name" | "unit" | "type">[]}
        products={availableProducts as Pick<Item, "id" | "name" | "unit" | "type">[]}
        recipe={recipe as Recipe}
        variantChoices={outputs.variantChoices}
        recipeItems={recipe.recipe_items as RecipeItemWithItem[]}
        units={(unitsData ?? []).map((u: { code: string }) => u.code)}
        stations={(await getStations()).filter((st) => { const a = allowedStations; return !a || a.includes(st.code); })}
      />
    </Page>
  );
}
