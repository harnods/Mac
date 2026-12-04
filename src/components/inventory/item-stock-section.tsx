"use client";

import { Fragment, useState } from "react";
import { Autocomplete, DetailSection, InfoList, Text, TextLink, type InfoRow } from "@/pixel";
import { convertToItemUnit, formatNum, rollupItemQty, unitOptionsForItem } from "@/lib/units";
import { formatDate, formatRp } from "@/lib/format";
import { defaultCostBreakdown } from "@/lib/cogs";
import type { StockMode } from "@/lib/item-types";
import type { UnitCode } from "@/lib/supabase/types";
import { ItemPhoto } from "@/components/inventory/item-photo";

type Props = {
  /** The info section's heading, e.g. "Ingredient info". */
  /** Section title; none for products (they open on their photo and info). */
  title?: string;
  description?: string | null;
  /** Shown first in the info (products); null shows "—", undefined hides the row. */
  sku?: string | null;
  /** The product's recipe, linked (null: none yet; undefined hides the row). */
  recipe?: { id: string; name: string } | null;
  baseUnit: UnitCode;
  onHand: number;
  reserved: number;
  stockMode: StockMode;
  hasCategories: boolean;
  categoryName: string | null;
  locationName?: string | null;
  lastPurchaseCost: number | null;
  avgPurchaseCost: number | null;
  defaultPurchaseCost: number | null;
  defaultPurchaseCostUnit: UnitCode | null;
  purchaseUnit: UnitCode | null;
  purchaseUnitQty: number | null;
  conversions?: { from_unit: string; factor: number; to_unit: string }[];
  showSellPrice?: boolean;
  sellPrice?: number | null;
  /** Shown on the order menu (products); "On menu" row when given. */
  onMenu?: boolean | null;
  station?: string | null;
  updatedAt: string;
  updaterLabel: string | null;
  /** "Add-on for" (an add-on's products) or "Add-ons" (a product's add-ons), each with its +price. */
  addons?: { label: string; rows: { id: string; name: string; price: number }[] };
  /** Shown 240×240 left of the info (products). */
  /** `editItemId`: the user may edit the item, so the photo can be changed in place. */
  photo?: { src: string | null; name: string; editItemId?: string };
};

/**
 * The item detail body's first regions (details-page-format.md § C): the
 * record's info as label/value rows with the last-updated line under them,
 * then its stock figures.
 */
export function ItemStockSection({
  title,
  description = null,
  sku,
  recipe,
  baseUnit,
  onHand,
  reserved,
  stockMode,
  hasCategories,
  categoryName,
  locationName = null,
  lastPurchaseCost,
  avgPurchaseCost,
  defaultPurchaseCost,
  defaultPurchaseCostUnit,
  purchaseUnit,
  purchaseUnitQty,
  conversions = [],
  showSellPrice = false,
  sellPrice = null,
  onMenu = null,
  station = null,
  addons,
  updatedAt,
  updaterLabel,
  photo,
}: Props) {
  const available = onHand - reserved;

  // The unit the stock is shown in: any unit this item can be counted in
  // (g/kg, its unit conversions, its purchase unit). Starts on the unit the
  // numbers would roll up to anyway.
  const unitItem = {
    unit: baseUnit,
    purchase_unit: purchaseUnit ?? null,
    purchase_unit_qty: purchaseUnitQty ?? null,
    item_unit_conversions: conversions,
  };
  const stockUnits = unitOptionsForItem(unitItem);
  const [viewUnit, setViewUnit] = useState<string | null>(null);
  const shownUnit = viewUnit ?? rollupItemQty(onHand, unitItem).unit;
  const perUnit = convertToItemUnit(1, shownUnit as UnitCode, unitItem) || 1;
  const inUnit = (baseValue: number) => `${formatNum(baseValue / perUnit)} ${shownUnit}`;

  const breakdown = defaultCostBreakdown({
    unit: baseUnit,
    last_purchase_cost: lastPurchaseCost,
    avg_purchase_cost: avgPurchaseCost,
    default_purchase_cost: defaultPurchaseCost,
    default_purchase_cost_unit: defaultPurchaseCostUnit,
    purchase_unit: purchaseUnit,
    purchase_unit_qty: purchaseUnitQty,
  });

  const infoRows: InfoRow[] = [
    { label: "SKU", value: sku || null, hidden: sku === undefined },
    { label: "Description", value: description, hidden: !description },
    { label: "Category", value: categoryName, hidden: !hasCategories },
    { label: "Station", value: locationName, hidden: !locationName },
    { label: "Default base unit", value: baseUnit },
    { label: "On menu", value: onMenu ? "Yes" : "No", hidden: onMenu == null },
    { label: "Selling price", value: sellPrice != null ? formatRp(sellPrice) : null, hidden: !showSellPrice },
    { label: "Station", value: station, hidden: !station },
    {
      label: addons?.label ?? "Add-ons",
      hidden: !addons,
      value: addons?.rows.length ? (
        // Two aligned columns, name and +price, so the list reads like a table.
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "max-content max-content",
            columnGap: "var(--mp-spacing-6)",
            rowGap: "var(--mp-spacing-1)",
          }}
        >
          {addons.rows.map((r) => (
            <Fragment key={r.id}>
              <TextLink href={`/inventory/products/${r.id}`}>{r.name}</TextLink>
              <Text as="span" style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{`+${formatRp(r.price)}`}</Text>
            </Fragment>
          ))}
        </div>
      ) : null,
    },
    {
      label: "Recipe",
      hidden: recipe === undefined,
      value: recipe ? <TextLink href={`/recipes/${recipe.id}`}>{recipe.name}</TextLink> : null,
    },
    {
      label: "Purchase unit",
      value: `1 ${purchaseUnit} = ${formatNum(purchaseUnitQty ?? 0)} ${baseUnit}`,
      hidden: !(purchaseUnit && purchaseUnitQty != null),
    },
    {
      label: "Default purchase cost",
      hidden: defaultPurchaseCost == null,
      value: (
        <>
          {formatRp(defaultPurchaseCost ?? 0)} / {defaultPurchaseCostUnit ?? baseUnit}
          {breakdown != null && (
            <Text
              as="span"
              size="body-small"
              style={{ display: "block", color: "var(--mp-colors-text-secondary)" }}
            >
              {formatRp(breakdown)} / {baseUnit}
            </Text>
          )}
        </>
      ),
    },
    {
      label: "Last purchase cost",
      value: `${formatRp(lastPurchaseCost ?? 0)} / ${baseUnit}`,
      hidden: lastPurchaseCost == null,
    },
    {
      label: "Avg. purchase cost",
      value: `${formatRp(avgPurchaseCost ?? 0)} / ${baseUnit}`,
      hidden: avgPurchaseCost == null,
    },
  ];

  const stockRows: InfoRow[] = [
    {
      label: "On hand",
      value: inUnit(onHand),
      hidden: stockMode !== "full",
    },
    {
      label: "Reserved",
      value: inUnit(reserved),
      hidden: stockMode !== "full",
    },
    {
      label: "Available",
      value: inUnit(available),
    },
  ];

  return (
    <>
      <DetailSection title={title}>
        {/* With a photo: the photo (240×240) on the left, the info on the right. */}
        {/* Photo and info together take at most 8 of the 12 grid columns
            (24px gutters: 6 columns is the form width, (100% - 24px) / 2). */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            gap: "var(--mp-spacing-8)",
            maxWidth: "calc((100% + var(--mp-spacing-6)) * 2 / 3 - var(--mp-spacing-6))",
          }}
        >
          {photo && <ItemPhoto src={photo.src} name={photo.name} editItemId={photo.editItemId} />}
          <div
            style={{
              flex: "1 1 240px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "var(--mp-spacing-3)",
            }}
          >
            <InfoList rows={infoRows} />
            {/* Who changed it last, when known; the date always. */}
            <Text size="body-small" style={{ color: "var(--mp-colors-text-secondary)" }}>
              {updaterLabel
                ? `Last updated by ${updaterLabel} on ${formatDate(updatedAt)}`
                : `Last updated on ${formatDate(updatedAt)}`}
            </Text>
          </div>
        </div>
      </DetailSection>
      {stockMode !== "none" && (
        // The title with the unit switch beside it (a ghost Autocomplete).
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
            <Text as="h2" size="h2" weight="semiBold">
              Stock
            </Text>
            {stockUnits.length > 1 && (
              <Autocomplete
                variant="ghost"
                aria-label="Show stock in"
                value={shownUnit}
                onChange={(v) => v && setViewUnit(v)}
                isSearchable={false}
                options={stockUnits.map((u) => ({ value: u, label: u }))}
              />
            )}
          </div>
          <InfoList rows={stockRows} />
        </section>
      )}
    </>
  );
}
