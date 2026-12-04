import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { can, P, canViewCost, itemPerms, canAccessRecipeStation, canManageItemSuppliers } from "@/lib/permissions";
import { ItemStockSection } from "@/components/inventory/item-stock-section";
import { LinkedRecipeIngredientsTable } from "@/components/inventory/linked-recipe-ingredients-table";
import { SetIncludedProductsTable } from "@/components/inventory/set-included-products-table";
import { updaterName } from "@/lib/format";
import { ItemDetailActions } from "@/components/inventory/item-detail-actions";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug } from "@/lib/item-types";
import { Banner, Button, DetailBody, Page, Text } from "@/pixel";
import { ItemUsageTabs, type LedgerRow, type UsedInRecipeRow } from "@/components/inventory/item-usage-tabs";
import type { UnitConversionRow } from "@/components/inventory/unit-conversions-panel";
import { ItemSuppliersPanel, type ItemSupplierRow } from "@/components/inventory/item-suppliers-panel";
import type { ItemWithCategory, Updater } from "@/lib/supabase/types";
import { ItemChangelog, ProductDetailTabs, type ItemLogRow, type ProductSaleRow, type VariantTable } from "@/components/inventory/product-detail-tabs";
import { getProductVariants } from "@/lib/product-variants-server";
import { variantPrice, variantValues } from "@/lib/product-variants";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ itemType: string; id: string }>;
}) {
  // Server component, rendered once per request: timing it is safe.
  // eslint-disable-next-line react-hooks/purity
  const started = performance.now();
  const { itemType, id } = await params;
  const config = ITEM_TYPE_CONFIG[itemType as ItemTypeSlug];
  if (!config) notFound();

  const supabase = await createClient();

  const [
    profile,
    { data, error },
    { data: ledgerData },
    { data: setItemsData },
    { data: recipeData },
    { data: usageData },
    { data: conversionData },
    { data: itemSuppliersData },
    { data: allSuppliersData },
  ] = await Promise.all([
    getCurrentProfile(),
    supabase
      .from("items")
      .select("*, categories(id,name), location:stations!items_location_id_fkey(id,name), updater:profiles!updated_by(full_name,email)")
      .eq("id", id)
      .eq("type", config.dbType)
      .maybeSingle(),
    config.stockMode !== 'none'
      ? supabase
          .from("stock_ledger")
          .select("id, type, ref_id, qty_delta, on_hand_after, reserved_after, note, created_at")
          .eq("item_id", id)
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [] }),
    config.dbType === 'product'
      ? supabase
          .from("product_set_items")
          .select("product_id, qty, product:items!product_id(id, name, unit)")
          .eq("set_id", id)
      : Promise.resolve({ data: [] }),
    config.dbType === 'product'
      ? supabase
          .from("recipes")
          .select("id, name, station, recipe_items(id, quantity, unit, item:items!item_id(id, name, deleted_at))")
          .eq("product_id", id)
          .eq("recipe_type", "product")
          .is("variant_id", null)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    config.dbType === 'ingredient'
      ? supabase
          .from("recipe_items")
          .select("quantity, unit, recipe:recipes(id, name, recipe_type, product:items!product_id(id, name, type, unit))")
          .eq("item_id", id)
      : Promise.resolve({ data: [] }),
    config.dbType === 'ingredient'
      ? supabase
          .from("item_unit_conversions")
          .select("id, from_unit, factor, to_unit")
          .eq("item_id", id)
          .order("from_unit")
      : Promise.resolve({ data: [] }),
    config.dbType === 'ingredient'
      ? supabase
          .from("item_suppliers")
          .select("supplier_id, is_primary, created_at, updated_at, supplier:suppliers(id, name, supplier_pics(name, whatsapp, created_at)), updater:profiles!updated_by(full_name,email)")
          .eq("item_id", id)
      : Promise.resolve({ data: [] }),
    config.dbType === 'ingredient'
      ? supabase.from("suppliers").select("id, name").order("name")
      : Promise.resolve({ data: [] }),
  ]);

  const perms = itemPerms(profile, config.dbType);
  // Add without View (e.g. just saved a new item): back to the list.
  if (!perms.view && perms.create) redirect(`/inventory/${itemType}`);
  if (error || !data) notFound();
  if (!perms.view) notFound();
  // A product tied to a recipe station this role can't access is hidden entirely.
  if (
    config.dbType === "product" &&
    !canAccessRecipeStation(profile, (recipeData as { station?: string | null } | null)?.station ?? null)
  ) {
    notFound();
  }
  const item = data as ItemWithCategory & { product_kind?: string; status?: string };
  // Cost is restricted to the Super admin role — withhold the values entirely
  // from anyone else so they never reach the client.
  const viewCost = canViewCost(profile);
  const ledger = (ledgerData ?? []) as LedgerRow[];
  const unitConversions = (conversionData ?? []) as UnitConversionRow[];
  // Master units for the conversion-unit picker (ingredients only).
  const unitCodes = config.dbType === "ingredient"
    ? (((await supabase.from("units").select("code").order("is_system", { ascending: false }).order("code")).data ?? []) as { code: string }[]).map((u) => u.code)
    : [];
  const setItems = (setItemsData ?? []) as unknown as { product_id: string; qty: number; product: { id: string; name: string; unit: string } | null }[];
  const usedInRecipes = ((usageData ?? []) as unknown as {
    quantity: number;
    unit: string;
    recipe: {
      id: string;
      name: string;
      recipe_type: string;
      product: { id: string; name: string; type: string; unit: string } | null;
    } | null;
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

  type RecipeIngredient = { id: string; quantity: number; unit: string; item: { id: string; name: string; deleted_at: string | null } | null };
  type LinkedRecipe = { id: string; name: string; recipe_items: RecipeIngredient[] };
  const linkedRecipe = recipeData as LinkedRecipe | null;

  // Product tabs: its sales. Every item type has a changelog (item_logs).
  const isProduct = config.dbType === "product";

  // Add-ons: for an add-on, the products it goes on; for a product, the add-ons
  // offered on it. Each with its +price on that product (product_addons).
  type AddonLink = { id: string; name: string; price: number };
  let addonLinks: { label: string; rows: AddonLink[] } | undefined;
  if (isProduct) {
    const isAddon = !!(item as { is_addon?: boolean | null }).is_addon;
    const { data: links } = isAddon
      ? await supabase.from("product_addons").select("price, other:items!product_id(id, name, deleted_at)").eq("addon_id", id)
      : await supabase.from("product_addons").select("price, other:items!addon_id(id, name, deleted_at)").eq("product_id", id);
    const rows = ((links ?? []) as unknown as { price: number; other: { id: string; name: string; deleted_at: string | null } | null }[])
      .filter((l) => l.other && !l.other.deleted_at)
      .map((l) => ({ id: l.other!.id, name: l.other!.name, price: Number(l.price) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (isAddon || rows.length) addonLinks = { label: isAddon ? "Add-on for" : "Add-ons", rows };
  }
  // Variants: each combination of the product's attributes, with its price.
  let variantTable: VariantTable | undefined;
  if (isProduct) {
    const [{ options, variants }, { data: variantRecipes }] = await Promise.all([
      getProductVariants(supabase, id),
      supabase.from("recipes").select("id, name, variant_id").eq("product_id", id).not("variant_id", "is", null),
    ]);
    const recipeOf = new Map(
      ((variantRecipes ?? []) as { id: string; name: string; variant_id: string }[]).map((r) => [r.variant_id, r]),
    );
    const base = Number(item.sell_price ?? 0);
    const priceEach = !!(item as { variant_price_each?: boolean }).variant_price_each;
    if (variants.length)
      variantTable = {
        attributes: options.map((o) => o.name),
        productId: id,
        canAddRecipe: can(profile, P.RECIPES_CREATE),
        rows: variants.map((v) => ({
          id: v.id,
          values: variantValues(options, v.value_ids),
          price: variantPrice(base, priceEach, v),
          isActive: v.is_active,
          recipe: recipeOf.get(v.id) ?? null,
        })),
      };
  }
  const [{ data: saleData }, { data: logData }, { data: catNames }, { data: locNames }] = await Promise.all([
    isProduct
      ? supabase
          .from("sales_entry_items")
          .select("qty, unit, entry:sales_entries!inner(id, number, entry_date, shift)")
          .eq("product_id", id)
          .limit(1000)
      : Promise.resolve({ data: [] }),
    supabase
      .from("item_logs")
      .select("id, action, changes, created_at, actor:profiles!actor_id(full_name,email)")
      .eq("item_id", id)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("categories").select("id,name"),
    supabase.from("stations").select("id,name,code"),
  ]);
  const productSales: ProductSaleRow[] = ((saleData ?? []) as unknown as {
    qty: number; unit: string; entry: { id: string; number: number; entry_date: string; shift: string | null };
  }[])
    .map((r) => ({ entryId: r.entry.id, entryNumber: r.entry.number, date: r.entry.entry_date, shift: r.entry.shift, qty: Number(r.qty), unit: r.unit }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const itemLogs: ItemLogRow[] = ((logData ?? []) as unknown as {
    id: string; action: ItemLogRow["action"]; changes: ItemLogRow["changes"]; created_at: string; actor: Updater | null;
  }[]).map((l) => ({ id: l.id, action: l.action, changes: l.changes ?? {}, actorName: l.actor ? updaterName(l.actor) : null, createdAt: l.created_at }));
  const logNames: Record<string, string> = Object.fromEntries(
    [
      ...((catNames ?? []) as { id: string; name: string }[]).map((r) => [r.id, r.name]),
      // Stations by id (an asset's place) and by code (a product's station).
      ...((locNames ?? []) as { id: string; name: string; code: string }[]).flatMap((r) => [[r.id, r.name], [r.code, r.name]]),
    ],
  );
  const todayJakarta = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  // Suppliers tab (ingredients): primary first, then by name.
  const itemSuppliers: ItemSupplierRow[] = ((itemSuppliersData ?? []) as unknown as {
    supplier_id: string;
    is_primary: boolean;
    updated_at: string;
    supplier: { id: string; name: string; supplier_pics: { name: string; whatsapp: string | null; created_at: string }[] } | null;
    updater: Updater | null;
  }[])
    .filter((r) => r.supplier)
    .map((r) => {
      const pics = [...r.supplier!.supplier_pics].sort((a, b) => a.created_at.localeCompare(b.created_at));
      return {
        supplierId: r.supplier_id,
        name: r.supplier!.name,
        isPrimary: r.is_primary,
        pic: pics[0] ? { name: pics[0].name, whatsapp: pics[0].whatsapp } : null,
        updatedAt: r.updated_at,
        updaterLabel: r.updater ? updaterName(r.updater) : null,
      };
    })
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.name.localeCompare(b.name));
  const allSuppliers = (allSuppliersData ?? []) as { id: string; name: string }[];

  const onHand = Number(item.on_hand);
  const reserved = Number(item.reserved);
  // eslint-disable-next-line react-hooks/purity
  const serverMs = Math.round(performance.now() - started);

  return (
    <Page
      title={item.name}
      breadcrumb={[{ label: config.label, href: `/inventory/${itemType}` }]}
      actions={
        perms.edit || perms.delete ? (
          <ItemDetailActions
            itemTypeSlug={itemType as ItemTypeSlug}
            itemId={item.id}
            name={item.name}
            backUrl={`/inventory/${itemType}`}
            productStatus={
              config.dbType === "product" && item.status != null
                ? ((item.status ?? "active") as "active" | "draft" | "archived")
                : undefined
            }
            hasSales={productSales.length > 0}
            canEdit={perms.edit}
            canDelete={perms.delete}
          />
        ) : undefined
      }
    >
    <DetailBody>
      {/* Server render time — a temporary perf diagnostic, kept from before. */}
      <Text
        as="span"
        size="label-small"
        aria-hidden="true"
        style={{
          position: "fixed",
          bottom: "var(--mp-spacing-1)",
          left: "var(--mp-spacing-2)",
          zIndex: 60,
          pointerEvents: "none",
          userSelect: "none",
          color: "var(--mp-colors-text-secondary)",
        }}
      >
        server{" "}
        <span
          style={{
            color:
              serverMs < 150
                ? "var(--mp-colors-text-success)"
                : serverMs < 500
                  ? "var(--mp-colors-text-warning)"
                  : "var(--mp-colors-text-danger)",
          }}
        >
          {serverMs}ms
        </span>
      </Text>

      {/* Draft / archived: said here, never as a badge in the page title (owner). */}
      {item.status === "archived" && (
        <Banner variant="info" title="Archived">
          This product is no longer sold. It stays for its sales history.
        </Banner>
      )}
      {item.status === "draft" && (
        <Banner variant="info" title="Draft">
          This product is not on the order menu yet.
        </Banner>
      )}

      <ItemStockSection
        // Products open straight on their photo and info, no section title.
        title={config.dbType === "product" ? undefined : `${config.singular} info`}
        description={item.description}
        sku={config.dbType === "product" ? ((item as { sku?: string | null }).sku ?? null) : undefined}
        recipe={isProduct ? (linkedRecipe ? { id: linkedRecipe.id, name: linkedRecipe.name } : null) : undefined}
        baseUnit={item.unit}
        onHand={onHand}
        reserved={reserved}
        stockMode={config.stockMode}
        hasCategories={config.hasCategories}
        categoryName={item.categories?.name ?? null}
        locationName={config.dbType === "supply" ? ((item as unknown as { location?: { name: string } | null }).location?.name ?? null) : null}
        lastPurchaseCost={viewCost ? item.last_purchase_cost : null}
        avgPurchaseCost={viewCost ? item.avg_purchase_cost : null}
        defaultPurchaseCost={viewCost ? item.default_purchase_cost : null}
        defaultPurchaseCostUnit={viewCost ? item.default_purchase_cost_unit : null}
        purchaseUnit={item.purchase_unit}
        purchaseUnitQty={item.purchase_unit_qty}
        conversions={unitConversions}
        // An add-on is priced per product (Add-on for), not on its own.
        showSellPrice={config.showSellable && !(item as { is_addon?: boolean | null }).is_addon}
        sellPrice={item.sell_price}
        onMenu={config.showSellable && !(item as { is_addon?: boolean | null }).is_addon ? !!(item as { is_sellable?: boolean | null }).is_sellable : null}
        station={config.dbType === "product" ? (logNames[item.station ?? "bar"] ?? item.station ?? "Bar") : null}
        updatedAt={item.updated_at}
        updaterLabel={item.updater ? updaterName(item.updater) : null}
        addons={addonLinks}
        photo={config.showPhoto ? { src: item.image_url, name: item.name, editItemId: perms.edit ? item.id : undefined } : undefined}
      />

      {isProduct && (
        <ProductDetailTabs
          sales={productSales}
          variants={variantTable}
          logs={itemLogs}
          names={logNames}
          today={todayJakarta}
          recipeSlot={
            linkedRecipe ? (
              linkedRecipe.recipe_items.length === 0 ? (
                <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                  No ingredients in the recipe yet.
                </Text>
              ) : (
                <LinkedRecipeIngredientsTable ingredients={linkedRecipe.recipe_items} />
              )
            ) : (
              <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                No recipe yet.{" "}
                {perms.edit && (
                  <Button variant="textLink" href={`/recipes/new?productId=${item.id}&type=product`}>
                    Create recipe
                  </Button>
                )}
              </Text>
            )
          }
          setSlot={
            item.product_kind === "set" ? (
              setItems.length === 0 ? (
                <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                  No products in this set.
                </Text>
              ) : (
                <SetIncludedProductsTable items={setItems} />
              )
            ) : undefined
          }
        />
      )}

      {/* Stock and usage — only for items with stock */}
      {config.stockMode !== 'none' && (
        <ItemUsageTabs
          ledger={ledger}
          itemUnit={item.unit}
          usedInRecipes={config.dbType === "ingredient" ? usedInRecipes : undefined}
          unitConversions={config.dbType === "ingredient" ? unitConversions : undefined}
          itemId={item.id}
          canEditConversions={perms.edit}
          itemName={item.name}
          onHand={onHand}
          purchaseUnit={item.purchase_unit}
          purchaseUnitQty={item.purchase_unit_qty}
          canManualAdjust={perms.edit && (config.dbType === "ingredient" || config.dbType === "supply")}
          showReserved={config.stockMode === "full"}
          units={unitCodes}
          changelogSlot={<ItemChangelog logs={itemLogs} names={logNames} />}
          suppliersSlot={
            config.dbType === "ingredient" ? (
              <ItemSuppliersPanel
                itemId={item.id}
                rows={itemSuppliers}
                suppliers={allSuppliers}
                canEdit={canManageItemSuppliers(profile)}
              />
            ) : undefined
          }
        />
      )}
    </DetailBody>
    </Page>
  );
}
