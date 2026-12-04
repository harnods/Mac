import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P, modulePerms, canAccessRecipeStation } from "@/lib/permissions";
import { LinkedRecipeIngredientsTable } from "@/components/inventory/linked-recipe-ingredients-table";
import { ItemDetailActions } from "@/components/inventory/item-detail-actions";
import { PrepItemSaleSection } from "@/components/inventory/prep-item-sale-section";
import { RecipeDrawerTrigger } from "@/components/recipes/recipe-drawer";
import { Button, DetailBody, DetailSection, InfoList, Page, Text } from "@/pixel";
import { Qty } from "@/components/shared/qty";
import { formatDate, updaterName } from "@/lib/format";
import { PrepOrderHistoryTable } from "@/components/inventory/prep-order-history-table";
import { ItemUsageTabs, type LedgerRow, type UsedInRecipeRow } from "@/components/inventory/item-usage-tabs";
import type { Updater } from "@/lib/supabase/types";
import { getStations } from "@/lib/stations-server";
import { loadItemChangelog } from "@/lib/item-changelog";
import { ItemChangelog } from "@/components/inventory/product-detail-tabs";

export const dynamic = "force-dynamic";

type PrepOrder = {
  id: string;
  number: number | null;
  status: string;
  target_qty: number | null;
  qty_to_prep: number | null;
  yield_variance_reason: string | null;
  planned_date: string;
};

export default async function PrepItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  const perms = modulePerms(profile, "prep_items");
  // Add without View (e.g. just saved a new prep item): back to the list.
  if (!perms.view && perms.create) redirect("/inventory/prep-items");
  if (!perms.view) notFound();
  const changelog = await loadItemChangelog(id);
  const supabase = await createClient();

  const [{ data: itemData, error }, { data: ordersData }, { data: recipeData }, { data: catData }, { data: unitData }, { data: ledgerData }, { data: usageData }] =
    await Promise.all([
      supabase
        .from("items")
        .select("id, name, unit, on_hand, reserved, is_sellable, sell_price, station, description, category_id, image_url, updated_at, updater:profiles!updated_by(full_name,email)")
        .eq("id", id)
        .eq("type", "prep_item")
        .maybeSingle(),
      supabase
        .from("prep_orders")
        .select("id, number, status, target_qty, qty_to_prep, yield_variance_reason, planned_date")
        .eq("product_id", id)
        .order("planned_date", { ascending: false }),
      supabase
        .from("recipes")
        .select("id, name, station, recipe_items(id, quantity, unit, item:items!item_id(id, name, deleted_at))")
        .eq("product_id", id)
        .maybeSingle(),
      supabase.from("categories").select("id, name").eq("type", "product").order("name"),
      supabase.from("units").select("code").order("is_system", { ascending: false }).order("code"),
      supabase
        .from("stock_ledger")
        .select("id, type, ref_id, qty_delta, on_hand_after, reserved_after, note, created_at")
        .eq("item_id", id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("recipe_items")
        .select("quantity, unit, recipe:recipes(id, name, recipe_type, product:items!product_id(id, name, type, unit))")
        .eq("item_id", id),
    ]);

  if (error || !itemData) notFound();
  // Station scope: hide a prep item whose producing recipe is outside this role's station.
  if (!canAccessRecipeStation(profile, (recipeData as { station?: string | null } | null)?.station ?? null)) notFound();

  const item = itemData as unknown as {
    id: string; name: string; unit: string; on_hand: number; reserved: number;
    is_sellable: boolean; sell_price: number | null; station: string | null;
    description: string | null; category_id: string | null; image_url: string | null;
    updated_at: string; updater: Updater | null;
  };
  const orders = (ordersData ?? []) as PrepOrder[];
  type RecipeIngredient = { id: string; quantity: number; unit: string; item: { id: string; name: string; deleted_at: string | null } | null };
  const recipe = recipeData as unknown as { id: string; name: string; recipe_items: RecipeIngredient[] } | null;
  const productCategories = (catData ?? []) as { id: string; name: string }[];
  const unitList = (unitData ?? []).map((u: { code: string }) => u.code);
  const ledger = (ledgerData ?? []) as LedgerRow[];
  const usedInRecipes = ((usageData ?? []) as unknown as {
    quantity: number;
    unit: string;
    recipe: { id: string; name: string; recipe_type: string; product: { id: string; name: string; type: string; unit: string } | null } | null;
  }[])
    .filter((row) => row.recipe)
    .map((row) => ({
      id: row.recipe!.id,
      name: row.recipe!.name,
      recipeType: row.recipe!.recipe_type,
      quantity: row.quantity,
      unit: row.unit,
      product: row.recipe!.product,
    })) satisfies UsedInRecipeRow[];

  const available = Number(item.on_hand) - Number(item.reserved);

  return (
    <Page
      title={item.name}
      breadcrumb={[{ label: "Prep items", href: "/inventory/prep-items" }]}
      actions={
        perms.edit || perms.delete ? (
          <ItemDetailActions
            itemTypeSlug="prep-items"
            itemId={item.id}
            name={item.name}
            backUrl="/inventory/prep-items"
            canEdit={perms.edit}
            canDelete={perms.delete}
          />
        ) : undefined
      }
    >
      <DetailBody>
        <DetailSection title="Prep item info">
          <InfoList
            rows={[
              { label: "On hand", value: <Qty value={available} unit={item.unit} /> },
              {
                label: "Recipe",
                value: recipe ? (
                  // Server page: no render-prop trigger (functions can't cross to the
                  // client); the default trigger is the same text-link button.
                  <RecipeDrawerTrigger recipeId={recipe.id} recipeName={recipe.name} />
                ) : (
                  <>
                    No recipe yet.{" "}
                    <Button variant="textLink" href={`/recipes/new?productId=${item.id}&type=wip`}>
                      Create recipe
                    </Button>
                  </>
                ),
              },
            ]}
          />
          <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
            Last updated by {updaterName(item.updater)} on {formatDate(item.updated_at)}
          </Text>
        </DetailSection>

        {/* Available for sale — sits under the info, before the tabs. */}
        {perms.edit && (
          <PrepItemSaleSection
            item={{
              id: item.id,
              is_sellable: item.is_sellable,
              sell_price: item.sell_price,
              station: item.station,
              description: item.description,
              category_id: item.category_id,
              image_url: item.image_url,
              unit: item.unit,
            }}
            categories={productCategories}
            units={unitList}
            stations={await getStations()}
          />
        )}

        {/* Tabs: Prep orders · Stock movements · Used in recipes · Changelog */}
        <ItemUsageTabs
          ledger={ledger}
          itemUnit={item.unit}
          usedInRecipes={usedInRecipes}
          onHand={Number(item.on_hand)}
          showReserved
          prepOrdersSlot={<PrepOrderHistoryTable orders={orders} itemUnit={item.unit} />}
          // The recipe that makes this prep item, as on a product's detail.
          ownRecipeSlot={
            recipe ? (
              recipe.recipe_items.length === 0 ? (
                <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                  No ingredients in the recipe yet.
                </Text>
              ) : (
                <LinkedRecipeIngredientsTable ingredients={recipe.recipe_items} />
              )
            ) : (
              <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                No recipe yet.{" "}
                {can(profile, P.RECIPES_CREATE) && (
                  <Button variant="textLink" href={`/recipes/new?productId=${item.id}&type=wip`}>
                    Create recipe
                  </Button>
                )}
              </Text>
            )
          }
          changelogSlot={<ItemChangelog logs={changelog.logs} names={changelog.names} />}
        />
      </DetailBody>
    </Page>
  );
}
