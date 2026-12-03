import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { modulePerms, canAccessRecipeStation, canViewCost } from "@/lib/permissions";
import { convertToPieces, formatNum } from "@/lib/units";
import { formatRp, formatDate, updaterName } from "@/lib/format";
import { Qty } from "@/components/shared/qty";
import { DetailBody, DetailSection, InfoList, Page, Text } from "@/pixel";
import { ItemPhoto } from "@/components/inventory/item-photo";
import { RecipeDetailActions } from "@/components/recipes/recipe-detail-actions";
import { RecipeIngredientsList } from "@/components/recipes/recipe-ingredients-list";
import type { CostableItem } from "@/lib/cogs";
import { calculateRecipeCostRecursive } from "@/lib/cogs-server";
import type { RecipeWithItems } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

const secondary = { color: "var(--mp-colors-text-secondary)" } as const;

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "recipes");
  // Add without View (e.g. just saved a new recipe): back to the list.
  if (!perms.view && perms.create) redirect("/recipes");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("recipes")
    .select(
      "*, recipe_items(id, item_id, quantity, unit, item:items(id,name,unit,type,deleted_at,category:categories(name),last_purchase_cost,avg_purchase_cost,default_purchase_cost,default_purchase_cost_unit,purchase_unit,purchase_unit_qty)), updater:profiles!updated_by(full_name,email), product:items!product_id(id,name,unit,type,sell_price,image_url)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) notFound();
  const stationCode = (data as { station?: string | null }).station ?? null;
  const { data: stationRow } = stationCode
    ? await supabase.from("stations").select("name").eq("code", stationCode).maybeSingle()
    : { data: null };
  const stationName = (stationRow as { name: string } | null)?.name ?? null;
  type RecipeItemWithCost = {
    id: string;
    item_id: string;
    quantity: number;
    unit: string;
    item: (CostableItem & { id: string; name: string; type: string; deleted_at: string | null; category: { name: string } | null }) | null;
  };
  const recipe = data as Omit<RecipeWithItems, "recipe_items"> & {
    recipe_items: RecipeItemWithCost[];
    recipe_type?: string | null;
    unit?: string | null;
    weight_per_pcs?: number | null;
    weight_unit?: string | null;
    product: { id: string; name: string; unit: string; type: string; sell_price: number | null } | null;
  };
  const recipeType: "wip" | "product" =
    recipe.recipe_type === "product" ? "product"
    : recipe.recipe_type === "wip"    ? "wip"
    : recipe.product?.type === "prep_item" ? "wip" : "product";
  const isWip = recipeType === "wip";
  if (!canAccessRecipeStation(profile, recipe.station)) notFound();
  // COGS / margin is confidential — Super admin only.
  const viewCost = canViewCost(profile);

  const cogs = await calculateRecipeCostRecursive(supabase, recipe.recipe_items, recipe.yield_qty);
  const sellPrice = recipe.product?.sell_price ?? null;
  const cogsPercent = !isWip && sellPrice != null && sellPrice > 0 ? (cogs.costPerYieldUnit / sellPrice) * 100 : null;
  const yieldUnit = isWip ? (recipe.unit ?? recipe.product?.unit ?? null) : (recipe.product?.unit ?? null);
  const totalPcs =
    recipe.weight_per_pcs != null && yieldUnit != null
      ? convertToPieces(recipe.yield_qty, yieldUnit, recipe.weight_per_pcs, recipe.weight_unit)
      : null;

  return (
    <Page
      title={recipe.name}
      breadcrumb={[{ label: "Recipes", href: "/recipes" }]}
      actions={
        perms.edit || perms.delete ? (
          <RecipeDetailActions id={id} name={recipe.name} canEdit={perms.edit} canDelete={perms.delete} />
        ) : undefined
      }
    >
      <DetailBody>
        {recipe.product && (
          <DetailSection title="Recipe info">
            {/* The output's photo on the left (like the product page), the info on the right. */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "flex-start",
                gap: "var(--mp-spacing-8)",
                maxWidth: "calc((100% + var(--mp-spacing-6)) * 2 / 3 - var(--mp-spacing-6))",
              }}
            >
              <ItemPhoto src={(recipe.product as { image_url?: string | null }).image_url} name={recipe.product.name} />
              <div style={{ flex: "1 1 240px", minWidth: 0 }}>
            <InfoList
              rows={[
                { label: "Recipe type", value: isWip ? "For prep item" : "Product" },
                { label: "Output", value: recipe.product.name },
                // The station (Settings > Stations), by its name.
                { label: "Station", value: recipe.station ? (stationName ?? recipe.station) : null },
                {
                  label: "Yield",
                  value: (
                    <>
                      <Qty value={recipe.yield_qty} unit={isWip ? (recipe.unit ?? recipe.product.unit) : recipe.product.unit} /> per prep
                    </>
                  ),
                },
                {
                  label: "Weight per pcs",
                  hidden: recipe.weight_per_pcs == null,
                  value:
                    recipe.weight_per_pcs != null ? (
                      <>
                        <Qty value={recipe.weight_per_pcs} unit={recipe.weight_unit ?? "g"} />
                        {totalPcs != null && isFinite(totalPcs) && (
                          <span style={secondary}> — {formatNum(totalPcs)} pcs total</span>
                        )}
                      </>
                    ) : null,
                },
                { label: "Last updated", value: `${formatDate(recipe.updated_at)} by ${updaterName(recipe.updater)}` },
              ]}
            />
              </div>
            </div>
          </DetailSection>
        )}

        <DetailSection title="Ingredients">
          <RecipeIngredientsList
            showCost={viewCost}
            rows={recipe.recipe_items.map((ri, idx) => ({
              ri,
              // Withhold cost figures from non-super-admins entirely.
              line: viewCost ? cogs.lines[idx] : { ...cogs.lines[idx], cost: null, source: null },
            }))}
          />
        </DetailSection>

        {viewCost && recipe.recipe_items.length > 0 && (
          <DetailSection title="Cost">
            <InfoList
              rows={[
                {
                  label: "Total COGS",
                  value: (
                    <>
                      {formatRp(cogs.totalCost)}
                      {cogs.hasIncompleteCost && (
                        <Text as="span" size="body-small" style={{ ...secondary, display: "block" }}>
                          Incomplete — some ingredients have no cost data
                        </Text>
                      )}
                    </>
                  ),
                },
                {
                  label: `Cost per ${yieldUnit ?? "unit"}`,
                  hidden: !(recipe.yield_qty !== 1 && yieldUnit),
                  value: formatRp(cogs.costPerYieldUnit),
                },
                { label: "Sell price", hidden: sellPrice == null, value: sellPrice != null ? formatRp(sellPrice) : null },
                {
                  label: "COGS %",
                  hidden: cogsPercent == null,
                  value: cogsPercent != null ? `${formatNum(cogsPercent)}%` : null,
                },
              ]}
            />
          </DetailSection>
        )}
      </DetailBody>
    </Page>
  );
}
