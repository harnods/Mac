"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  TableSelectLead,
  Badge,
  Button,
  Icon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  Popover,
  PopoverDivider,
  PopoverListItem,
  TableCell,
  TableRow,
  Text,
  TextLink,
  Tooltip,
} from "@/pixel";
import { MoreHorizontal } from "@/pixel/icons";
import { compatibleUnits, convert, formatNum } from "@/lib/units";
import { formatDate, updaterName } from "@/lib/format";
import { badgeColor } from "@/pixel/status";
import { ItemDeleteDialog } from "@/components/inventory/item-delete-dialog";
import { QuickAdjustDialog } from "@/components/inventory/quick-adjust-dialog";
import { QtyText } from "@/components/shared/qty-text";
import type { ItemWithCategory, UnitCode } from "@/lib/supabase/types";
import { ItemThumb } from "@/components/inventory/item-thumb";

const stop = (e: MouseEvent) => e.stopPropagation();

export function ItemTableRow({
  item,
  canEdit,
  canDelete,
  itemTypeSlug,
  showPhoto = false,
  showBrand = false,
  showCategory = true,
  showLocation = false,
  showOnHand = true,
  showReserved = true,
  showAvailable = true,
  showLastCost = false,
  showAvgCost = false,
  showDefaultCost = false,
  showSellable = false,
  showStation = false,
  showSku = false,
  stationNames = {},
  showSellingPrice = false,
  showAddOn = false,
  showRecipe = true,
  showLastUpdated = true,
  isSelected = false,
  onToggleSelect,
  hasRecipe,
  onAddSupplier,
  select,
}: {
  /** When set, the actions menu shows "Add supplier" (ingredients only). */
  onAddSupplier?: () => void;
  item: ItemWithCategory;
  /** Edit in the menu, and the on-hand quick adjust. */
  canEdit: boolean;
  /** Delete in the menu. */
  canDelete: boolean;
  itemTypeSlug: string;
  showPhoto?: boolean;
  showBrand?: boolean;
  showCategory?: boolean;
  showLocation?: boolean;
  showOnHand?: boolean;
  showReserved?: boolean;
  showAvailable?: boolean;
  showLastCost?: boolean;
  showAvgCost?: boolean;
  showDefaultCost?: boolean;
  showSellable?: boolean;
  /** Bar / Kitchen (products and prep items for sale). */
  showStation?: boolean;
  showSku?: boolean;
  /** Station name by code. */
  stationNames?: Record<string, string>;
  showSellingPrice?: boolean;
  showAddOn?: boolean;
  showRecipe?: boolean;
  showLastUpdated?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
  hasRecipe?: boolean;
  /** The leading checkbox cell, drawn by the table (bulk select). */
  /** The row's select checkbox (bulk select), drawn inside the first cell. */
  select?: React.ReactNode;
}) {
  const router = useRouter();
  // Auto-show large stock in the bigger unit (1000+ g → kg, 1000+ ml → l).
  const [viewUnit, setViewUnit] = useState<UnitCode>(() => {
    const oh = Number(item.on_hand);
    if (item.unit === "g" && oh >= 1000) return "kg";
    if (item.unit === "ml" && oh >= 1000) return "l";
    return item.unit;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);

  const units = compatibleUnits(item.unit);
  const otherUnits = units.filter((u) => u !== viewUnit && u !== item.unit);

  const onHand = convert(Number(item.on_hand), item.unit, viewUnit) ?? Number(item.on_hand);
  const reserved = convert(Number(item.reserved), item.unit, viewUnit) ?? Number(item.reserved);
  const available = onHand - reserved;

  // A row can belong to a different type than the list (e.g. a sellable prep
  // item shown in the Products list) — route it to its own detail/edit pages.
  const rowSlug = item.type === "prep_item" ? "prep-items" : itemTypeSlug;
  const href = `/inventory/${rowSlug}/${item.id}`;
  const rowStatus = (item as ItemWithCategory & { status?: string }).status;

  const go = (to: string) => {
    setMenuOpen(false);
    router.push(to);
  };
  const run = (fn: () => void) => {
    setMenuOpen(false);
    fn();
  };

  const money = (value: number | null, unit?: string | null) =>
    value != null ? `Rp${formatNum(value)}${unit ? `/${unit}` : ""}` : "—";

  return (
    <>
      {/* The whole row opens the item, as before (rule/table-rows-static allows
          `interactive` when the row is the target). Cells with their own
          controls stop the click. */}
      <TableRow interactive selected={isSelected} onClick={() => router.push(href)}>
        <TableCell>
          {/* First cell: the select checkbox, the photo, then the name. */}
          <TableSelectLead control={onToggleSelect ? select : undefined}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
              {showPhoto && <ItemThumb src={item.image_url} name={item.name} />}
              <TextLink
                href={href}
                onClick={(e) => {
                  e.stopPropagation();
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  router.push(href);
                }}
              >
                {item.name}
              </TextLink>
              {(rowStatus === "draft" || rowStatus === "archived") && (
                <Badge color={badgeColor(rowStatus)}>{rowStatus === "draft" ? "Draft" : "Archived"}</Badge>
              )}
            </span>
          </TableSelectLead>
        </TableCell>
        {showSku && (
          <TableCell className="pxl-datatable__td--nowrap">{(item as { sku?: string | null }).sku || "—"}</TableCell>
        )}
        {showBrand && <TableCell>{item.brand ?? "—"}</TableCell>}
        {showCategory && <TableCell>{item.categories?.name ?? "—"}</TableCell>}
        {showStation && (
          <TableCell>
            {(() => {
              const station = (item as { station?: string | null }).station;
              return station ? (stationNames[station] ?? station) : "—";
            })()}
          </TableCell>
        )}
        {showLocation && <TableCell>{item.location?.name ?? "—"}</TableCell>}
        {showOnHand && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            <QtyText
              value={onHand}
              unit={viewUnit}
              onClick={canEdit ? () => setAdjustOpen(true) : undefined}
              label={`Adjust stock for ${item.name}`}
              bare
            />
          </TableCell>
        )}
        {showReserved && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            <QtyText value={reserved} unit={viewUnit} bare />
          </TableCell>
        )}
        {showAvailable && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            <QtyText value={available} unit={viewUnit} bare />
          </TableCell>
        )}
        {(showOnHand || showReserved || showAvailable) && (
          <TableCell className="pxl-datatable__td--nowrap pxl-datatable__unit">{viewUnit}</TableCell>
        )}
        {showLastCost && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            {money(item.last_purchase_cost, item.unit)}
          </TableCell>
        )}
        {showAvgCost && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            {money(item.avg_purchase_cost, item.unit)}
          </TableCell>
        )}
        {showDefaultCost && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            {money(item.default_purchase_cost, item.default_purchase_cost_unit ?? item.unit)}
          </TableCell>
        )}
        {showSellable && (
          <TableCell>{item.is_sellable ? <Badge color={badgeColor("yes")}>Yes</Badge> : "—"}</TableCell>
        )}
        {showSellingPrice && (
          <TableCell align="right" className="pxl-datatable__td--nowrap">
            {money(item.sell_price)}
          </TableCell>
        )}
        {showAddOn && (
          <TableCell>{item.is_addon ? <Badge color={badgeColor("yes")}>Yes</Badge> : "—"}</TableCell>
        )}
        {hasRecipe !== undefined && showRecipe && (
          <TableCell>{hasRecipe ? <Badge color={badgeColor("yes")}>Yes</Badge> : "—"}</TableCell>
        )}
        {showLastUpdated && (
          <TableCell className="pxl-datatable__td--nowrap">
            <Text as="span">{formatDate(item.updated_at)}</Text>
            <Text as="span" size="body-small" className="pxl-datatable__sub" style={{ display: "block" }}>
              {updaterName(item.updater)}
            </Text>
          </TableCell>
        )}
        <TableCell align="right" onClick={stop}>
          <Popover
            isOpen={menuOpen}
            onClose={() => setMenuOpen(false)}
            placement="bottom-end"
            trigger={
              <Tooltip content="Actions" placement="left">
                <Button
                  variant="ghost"
                  iconOnly
                  aria-label={`Actions for ${item.name}`}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((o) => !o)}
                >
                  <Icon size="sm">
                    <MoreHorizontal />
                  </Icon>
                </Button>
              </Tooltip>
            }
          >
            <PopoverListItem onClick={() => go(href)}>View details</PopoverListItem>
            {canEdit && <PopoverListItem onClick={() => go(`${href}/edit`)}>Edit</PopoverListItem>}
            {onAddSupplier && <PopoverListItem onClick={() => run(onAddSupplier)}>Add supplier</PopoverListItem>}
            {(otherUnits.length > 0 || viewUnit !== item.unit) && (
              <>
                <PopoverDivider />
                {otherUnits.map((u) => (
                  <PopoverListItem key={u} onClick={() => run(() => setViewUnit(u))}>
                    View in {u}
                  </PopoverListItem>
                ))}
                {viewUnit !== item.unit && (
                  <PopoverListItem onClick={() => run(() => setViewUnit(item.unit))}>
                    View in {item.unit} (default)
                  </PopoverListItem>
                )}
              </>
            )}
            {showPhoto && item.image_url && (
              <>
                <PopoverDivider />
                <PopoverListItem onClick={() => run(() => setPhotoOpen(true))}>View photo</PopoverListItem>
              </>
            )}
            {canDelete && (
              <>
                <PopoverDivider />
                <PopoverListItem onClick={() => run(() => setDeleteOpen(true))}>Delete</PopoverListItem>
              </>
            )}
          </Popover>
        </TableCell>
      </TableRow>

      {canDelete && (
        <ItemDeleteDialog id={item.id} name={item.name} open={deleteOpen} onOpenChange={setDeleteOpen} />
      )}
      {canEdit && (
        <>
          <QuickAdjustDialog
            open={adjustOpen}
            onOpenChange={setAdjustOpen}
            itemId={item.id}
            itemName={item.name}
            itemUnit={item.unit}
            purchaseUnit={item.purchase_unit}
            purchaseUnitQty={item.purchase_unit_qty}
            unitConversions={
              (item as ItemWithCategory & {
                item_unit_conversions?: { from_unit: string; factor: number; to_unit: string }[];
              }).item_unit_conversions ?? []
            }
            onHand={Number(item.on_hand)}
          />
        </>
      )}
      {item.image_url && (
        <Modal isOpen={photoOpen} onClose={() => setPhotoOpen(false)} size="lg">
          <ModalContent>
            <ModalHeader>
              {item.name}
              <ModalCloseButton />
            </ModalHeader>
            <ModalBody>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image_url} alt={item.name} style={{ display: "block", width: "100%", height: "auto" }} />
            </ModalBody>
          </ModalContent>
        </Modal>
      )}
    </>
  );
}
