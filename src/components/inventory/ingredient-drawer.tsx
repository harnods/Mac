"use client";

import { useState, useEffect } from "react";
import {
  Divider,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerHeader,
  InfoList,
  SkeletonText,
  Text,
  type InfoRow,
} from "@/pixel";
import { formatNum } from "@/lib/units";
import { formatRp } from "@/lib/format";
import { Qty } from "@/components/shared/qty";
import { ItemQty } from "@/components/shared/item-qty";
import { defaultCostBreakdown } from "@/lib/cogs";
import { getIngredientDrawerData } from "@/app/actions/inventory";
import type { IngredientDrawerData } from "@/app/actions/inventory";

type Props = {
  itemId: string;
  itemName: string;
};

const muted = { color: "var(--mp-colors-text-secondary)" } as const;
const stack = (gap: string) => ({ display: "flex", flexDirection: "column", gap }) as const;

function Region({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={stack("var(--mp-spacing-3)")}>
      <Text as="h3" size="h3" weight="semiBold">
        {title}
      </Text>
      {children}
    </section>
  );
}

/** An item name that opens a quick preview of the item in a Pixel Drawer. */
export function IngredientDrawerTrigger({ itemId, itemName }: Props) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<IngredientDrawerData | null>(null);
  const [loading, setLoading] = useState(false);

  // Refetch every time it opens so cost visibility always reflects the current
  // (possibly previewed via "View as") role — never a stale cached payload.
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    getIngredientDrawerData(itemId).then((d) => {
      setData(d);
      setLoading(false);
    });
  }, [open, itemId]);

  const breakdown = data ? defaultCostBreakdown(data) : null;
  const close = () => setOpen(false);

  const stockRows: InfoRow[] = data
    ? [
        {
          label: "On hand",
          value: <ItemQty baseValue={data.on_hand} unit={data.unit} conversions={data.unit_conversions} />,
          hidden: data.stockMode !== "full",
        },
        {
          label: "Reserved",
          value: <ItemQty baseValue={data.reserved} unit={data.unit} conversions={data.unit_conversions} />,
          hidden: data.stockMode !== "full",
        },
        {
          label: "Available",
          value: <ItemQty baseValue={data.available} unit={data.unit} conversions={data.unit_conversions} />,
        },
      ]
    : [];

  const infoRows: InfoRow[] = data
    ? [
        { label: "Type", value: data.type },
        { label: "Category", value: data.category, hidden: !data.category },
        { label: "Default base unit", value: data.unit },
        {
          label: "Purchase unit",
          value: `1 ${data.purchase_unit} = ${formatNum(data.purchase_unit_qty ?? 0)} ${data.unit}`,
          hidden: !(data.purchase_unit && data.purchase_unit_qty != null),
        },
        {
          label: "Default purchase cost",
          hidden: data.default_purchase_cost == null,
          value: (
            <>
              {formatRp(data.default_purchase_cost ?? 0)} / {data.default_purchase_cost_unit ?? data.unit}
              {breakdown != null && (
                <Text as="span" size="body-small" style={{ display: "block", ...muted }}>
                  {formatRp(breakdown)} / {data.unit}
                </Text>
              )}
            </>
          ),
        },
        {
          label: "Last purchase cost",
          value: `${formatRp(data.last_purchase_cost ?? 0)} / ${data.unit}`,
          hidden: data.last_purchase_cost == null,
        },
        {
          label: "Avg. purchase cost",
          value: `${formatRp(data.avg_purchase_cost ?? 0)} / ${data.unit}`,
          hidden: data.avg_purchase_cost == null,
        },
        ...(data.computedCost
          ? [
              {
                label: "Yield",
                value: (
                  <>
                    <Qty value={data.computedCost.yieldQty} unit={data.computedCost.yieldUnit} /> per batch
                  </>
                ),
              },
              {
                label: "Recipe COGS",
                value: `${formatRp(data.computedCost.totalCost)}${data.computedCost.hasIncompleteCost ? " (incomplete)" : ""}`,
              },
              {
                label: `Cost per ${data.unit}`,
                value: `${formatRp(data.computedCost.costPerBaseUnit)} / ${data.unit}`,
              },
            ]
          : []),
      ]
    : [];

  return (
    <>
      <Button variant="textLink" onClick={() => setOpen(true)}>
        {itemName}
      </Button>

      <Drawer isOpen={open} onClose={close} isCloseOnEsc isCloseOnOverlayClick>
        <DrawerHeader>
          {data?.name ?? itemName}
          <DrawerCloseButton onClose={close} />
        </DrawerHeader>
        <DrawerBody>
          {loading && <SkeletonText />}

          {!loading && data && (
            <div style={stack("var(--mp-spacing-6)")}>
              {data.stockMode !== "none" && (
                <Region title="Stock">
                  <InfoList rows={stockRows} />
                </Region>
              )}

              <Region title="Details">
                <InfoList rows={infoRows} />
              </Region>

              {data.usedInRecipes.length > 0 && (
                <Region title="Used in recipes">
                  {/* A list: each recipe 8px above and below, a line under it (owner). */}
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {data.usedInRecipes.map((r, idx) => (
                      <div
                        key={`${r.id}-${idx}`}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "var(--mp-spacing-3)",
                          // The first row: no top padding, so the title is 12px above its text.
                          paddingTop: idx === 0 ? 0 : 8,
                          paddingBottom: 8,
                          // No line under the last one: the divider below would double it.
                          borderBottom:
                            idx < data.usedInRecipes.length - 1
                              ? "var(--mp-border-widths-sm) solid var(--pxl-border-default)"
                              : undefined,
                        }}
                      >
                        <Button variant="textLink" href={`/recipes/${r.id}`} onClick={close}>
                          {r.name}
                        </Button>
                        <Text as="span" size="body" style={muted}>
                          <Qty value={r.quantity} unit={r.unit} />
                        </Text>
                      </div>
                    ))}
                  </div>
                </Region>
              )}

              {/* A divider line, then the links to edit / open the item. */}
              <Divider />
              <div style={{ ...stack("var(--mp-spacing-2)"), alignItems: "flex-start" }}>
                {data.canEdit && (
                  <Button variant="textLink" href={data.editUrl} onClick={close}>
                    Edit {data.type.toLowerCase()}
                  </Button>
                )}
                <Button variant="textLink" href={data.itemPageUrl} onClick={close}>
                  View {data.type.toLowerCase()} page
                </Button>
                {data.producedByRecipe && (
                  <Button variant="textLink" href={`/recipes/${data.producedByRecipe.id}`} onClick={close}>
                    View recipe ({data.producedByRecipe.name})
                  </Button>
                )}
              </div>
            </div>
          )}
        </DrawerBody>
      </Drawer>
    </>
  );
}
