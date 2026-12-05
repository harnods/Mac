"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  FormControl,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Popover,
  PopoverListItem,
  Select,
  Table,
  TableBody,
  TableBulkBar,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  TableSelectLead,
  UrlSortHead,
} from "@/pixel";
import { ChevronDown } from "@/pixel/icons";
import { toast } from "@/pixel";
import { ItemTableRow } from "./item-table-row";
import { AddSupplierDialog, type SupplierOption } from "@/components/purchasing/add-supplier-dialog";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { getItemColumns } from "@/lib/item-columns";
import { bulkDeleteItems, bulkUpdateItems } from "@/app/actions/inventory";
import { ITEM_TYPE_CONFIG, type ItemTypeSlug, type StockMode } from "@/lib/item-types";
import type { ItemWithCategory } from "@/lib/supabase/types";

type Category = { id: string; name: string };

type Props = {
  items: ItemWithCategory[];
  categories: Category[];
  locations?: { id: string; name: string }[];
  /** Row Edit + quick adjust, bulk Edit, Add supplier. */
  canEdit: boolean;
  /** Row Delete and bulk Delete. */
  canDelete: boolean;
  /** Station name by code (the products Station column). */
  stationNames?: Record<string, string>;
  itemTypeSlug: ItemTypeSlug;
  showPhoto?: boolean;
  showBrand?: boolean;
  showCategory: boolean;
  showLocation?: boolean;
  stockMode: StockMode;
  showCost: boolean;
  showSellable?: boolean;
  showDefaultCost?: boolean;
  linkedRecipeProductIds?: Set<string>;
  /** Ingredients only: enables "Add supplier" per row and in bulk. */
  suppliers?: SupplierOption[];
};

const NONE = "__none__";

/**
 * The item list as a Pixel Table: a leading checkbox column when the role has
 * a bulk action (Edit / Add supplier need edit, Delete needs delete), and
 * while rows are selected the header row turns into the TableBulkBar (count +
 * a size="sm" Bulk actions menu + Esc hint), as the reference table does
 * (rule/table-select). Bulk Edit / Add supplier / Delete keep their old
 * behaviour; each opens a Pixel Modal.
 */
export function ItemBulkTable({
  items, categories, locations = [], stationNames = {}, canEdit, canDelete, itemTypeSlug, showPhoto = false, showBrand = false, showCategory, showLocation = false, stockMode, showCost, showSellable, showDefaultCost, linkedRecipeProductIds, suppliers,
}: Props) {
  const router = useRouter();
  const config = ITEM_TYPE_CONFIG[itemTypeSlug];
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Items targeted by the "Add supplier" dialog: one row (menu) or the bulk selection.
  const [supplierTarget, setSupplierTarget] = useState<{ ids: string[]; bulk: boolean } | null>(null);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editCategoryId, setEditCategoryId] = useState<string>("");
  const [editLocationId, setEditLocationId] = useState<string>("");
  const [editStation, setEditStation] = useState<string>("");
  const [editError, setEditError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const columns = getItemColumns({
    showBrand, showCategory, showLocation, stockMode, showCost, showSellable, showDefaultCost,
    hasRecipeColumn: !!linkedRecipeProductIds,
  });
  const { isVisible } = useColumnVisibility(`items-${itemTypeSlug}`, columns);

  const allIds = items.map((i) => i.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));
  const someSelected = selected.size > 0;
  const n = selected.size;
  const noun = (count: number) => (count === 1 ? config.singular.toLowerCase() : config.label.toLowerCase());
  // Products also bulk-edit their station.
  const stationOptions = Object.entries(stationNames)
    .map(([code, name]) => ({ value: code, label: name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const showStationEdit = !!showSellable && stationOptions.length > 0;
  const hasBulkEditFields = (showCategory && categories.length > 0) || showLocation || showStationEdit;
  const bulkEdit = canEdit && hasBulkEditFields;
  const bulkSupplier = canEdit && !!suppliers;
  // Row checkboxes only when at least one bulk action is permitted.
  const selectable = bulkEdit || bulkSupplier || canDelete;

  // Esc clears the selection (the bulk bar's hint), unless a modal is open.
  useEffect(() => {
    if (!someSelected || deleteOpen || editOpen || supplierTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(new Set());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [someSelected, deleteOpen, editOpen, supplierTarget]);

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(allIds));
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleBulkDelete() {
    startTransition(async () => {
      const res = await bulkDeleteItems([...selected]);
      if (!res.ok) { setServerError(res.error); return; }
      toast.success(`${n} ${noun(n)} deleted`);
      setSelected(new Set());
      setDeleteOpen(false);
      router.refresh();
    });
  }

  function openEdit() {
    setEditCategoryId("");
    setEditStation("");
    setEditLocationId("");
    setEditError(null);
    setServerError(null);
    setEditOpen(true);
  }

  function handleBulkEdit() {
    const patch: Record<string, unknown> = {};
    if (editCategoryId === NONE) patch.category_id = null;
    else if (editCategoryId) patch.category_id = editCategoryId;
    if (editLocationId === NONE) patch.location_id = null;
    else if (editLocationId) patch.location_id = editLocationId;
    if (editStation) patch.station = editStation;
    // rule/btn-no-disabled-validation: Save stays clickable; say why inline.
    if (!Object.keys(patch).length) {
      setEditError(
        showCategory && (showLocation || showStationEdit)
          ? "Choose a category or station to change."
          : showLocation || showStationEdit
            ? "Choose a station to change."
            : "Choose a category to change.",
      );
      return;
    }

    startTransition(async () => {
      const res = await bulkUpdateItems([...selected], patch);
      if (!res.ok) { setServerError(res.error); return; }
      toast.success(`${n} ${noun(n)} updated`);
      setSelected(new Set());
      setEditOpen(false);
      router.refresh();
    });
  }

  const selectHeader = (
    <span className="pxl-datatable__select" onClick={(e) => e.stopPropagation()}>
      <Checkbox
        aria-label="Select all rows"
        checked={allSelected}
        isIndeterminate={someSelected && !allSelected}
        onChange={toggleAll}
      />
    </span>
  );

  // On hand / Reserved / Available show numbers only; their unit has its own column.
  const hasStockColumn =
    (stockMode === "full" && (isVisible("onHand") || isVisible("reserved"))) ||
    (stockMode !== "none" && isVisible("available"));
  // Column count, for the bulk bar's full-width header cell.
  const visibleCount = [
    true, // name (with the select checkbox and photo)
    showSellable && isVisible("sku"),
    showBrand && isVisible("brand"),
    showCategory && isVisible("category"),
    showSellable && isVisible("station"),
    showLocation && isVisible("location"),
    stockMode === "full" && isVisible("onHand"),
    stockMode === "full" && isVisible("reserved"),
    stockMode !== "none" && isVisible("available"),
    hasStockColumn,
    showCost && isVisible("lastCost"),
    showCost && isVisible("avgCost"),
    showDefaultCost && isVisible("defaultCost"),
    showSellable && isVisible("sellable"),
    showSellable && isVisible("sellingPrice"),
    showSellable && isVisible("addOn"),
    !!linkedRecipeProductIds && isVisible("recipe"),
    isVisible("lastUpdated"),
    true, // actions
  ].filter(Boolean).length;

  return (
    <>
      <Table>
        <TableHead>
          <TableRow>
            {someSelected && selectable ? (
              <TableHeaderCell colSpan={visibleCount}>
                <TableBulkBar
                  hint={
                    <>
                      Press <kbd className="pxl-datatable__kbd">Esc</kbd> to clear
                    </>
                  }
                >
                  {selectHeader}
                  <span className="pxl-datatable__bulkbar-count">{n} selected</span>
                  <Popover
                    isOpen={bulkMenuOpen}
                    onClose={() => setBulkMenuOpen(false)}
                    placement="bottom-start"
                    trigger={
                      <Button
                        variant="secondary"
                        size="sm"
                        rightIcon={<ChevronDown size={16} aria-hidden="true" />}
                        aria-expanded={bulkMenuOpen}
                        onClick={() => setBulkMenuOpen((o) => !o)}
                      >
                        Bulk actions
                      </Button>
                    }
                  >
                    {bulkEdit && (
                      <PopoverListItem onClick={() => { setBulkMenuOpen(false); openEdit(); }}>
                        Edit
                      </PopoverListItem>
                    )}
                    {bulkSupplier && (
                      <PopoverListItem
                        onClick={() => { setBulkMenuOpen(false); setSupplierTarget({ ids: [...selected], bulk: true }); }}
                      >
                        Add supplier
                      </PopoverListItem>
                    )}
                    {canDelete && (
                      <PopoverListItem onClick={() => { setBulkMenuOpen(false); setServerError(null); setDeleteOpen(true); }}>
                        Delete
                      </PopoverListItem>
                    )}
                  </Popover>
                </TableBulkBar>
              </TableHeaderCell>
            ) : (
              <>
                <TableHeaderCell>
                  <TableSelectLead
                    control={
                      selectable ? (
                        <Checkbox
                          aria-label="Select all rows"
                          checked={allSelected}
                          isIndeterminate={someSelected && !allSelected}
                          onChange={toggleAll}
                        />
                      ) : undefined
                    }
                  >
                    <UrlSortHead colKey="name" type="text">Name</UrlSortHead>
                  </TableSelectLead>
                </TableHeaderCell>
                {showSellable && isVisible("sku") && <TableHeaderCell><UrlSortHead colKey="sku" type="text">SKU</UrlSortHead></TableHeaderCell>}
                {showBrand && isVisible("brand") && <TableHeaderCell><UrlSortHead colKey="brand" type="text">Brand</UrlSortHead></TableHeaderCell>}
                {showCategory && isVisible("category") && <TableHeaderCell>Category</TableHeaderCell>}
                {showSellable && isVisible("station") && <TableHeaderCell>Station</TableHeaderCell>}
                {showLocation && isVisible("location") && <TableHeaderCell>Station</TableHeaderCell>}
                {stockMode === "full" && isVisible("onHand") && <TableHeaderCell align="right"><UrlSortHead colKey="on_hand" type="number">On hand</UrlSortHead></TableHeaderCell>}
                {stockMode === "full" && isVisible("reserved") && <TableHeaderCell align="right"><UrlSortHead colKey="reserved" type="number">Reserved</UrlSortHead></TableHeaderCell>}
                {stockMode !== "none" && isVisible("available") && <TableHeaderCell align="right">Available</TableHeaderCell>}
                {hasStockColumn && <TableHeaderCell className="pxl-datatable__unit">Unit</TableHeaderCell>}
                {showCost && isVisible("lastCost") && <TableHeaderCell align="right"><UrlSortHead colKey="last_purchase_cost" type="number">Last cost</UrlSortHead></TableHeaderCell>}
                {showCost && isVisible("avgCost") && <TableHeaderCell align="right"><UrlSortHead colKey="avg_purchase_cost" type="number">Avg. cost</UrlSortHead></TableHeaderCell>}
                {showDefaultCost && isVisible("defaultCost") && <TableHeaderCell align="right"><UrlSortHead colKey="default_purchase_cost" type="number">Default cost</UrlSortHead></TableHeaderCell>}
                {showSellable && isVisible("sellable") && <TableHeaderCell><UrlSortHead colKey="is_sellable" type="text">On menu</UrlSortHead></TableHeaderCell>}
                {showSellable && isVisible("sellingPrice") && <TableHeaderCell align="right"><UrlSortHead colKey="sell_price" type="number">Selling price</UrlSortHead></TableHeaderCell>}
                {showSellable && isVisible("addOn") && <TableHeaderCell><UrlSortHead colKey="is_addon" type="text">Add-on</UrlSortHead></TableHeaderCell>}
                {linkedRecipeProductIds && isVisible("recipe") && <TableHeaderCell>Recipe</TableHeaderCell>}
                {isVisible("lastUpdated") && <TableHeaderCell><UrlSortHead colKey="updated_at" type="date">Last updated</UrlSortHead></TableHeaderCell>}
                <TableHeaderCell aria-label="Actions" />
              </>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((item) => (
            <ItemTableRow
              key={item.id}
              item={item}
              canEdit={canEdit}
              canDelete={canDelete}
              itemTypeSlug={itemTypeSlug}
              showPhoto={showPhoto}
              showSku={!!showSellable && isVisible("sku")}
              showBrand={showBrand && isVisible("brand")}
              showCategory={showCategory && isVisible("category")}
              showStation={!!showSellable && isVisible("station")}
              stationNames={stationNames}
              showLocation={showLocation && isVisible("location")}
              showOnHand={stockMode === "full" && isVisible("onHand")}
              showReserved={stockMode === "full" && isVisible("reserved")}
              showAvailable={stockMode !== "none" && isVisible("available")}
              showLastCost={showCost && isVisible("lastCost")}
              showAvgCost={showCost && isVisible("avgCost")}
              showDefaultCost={showDefaultCost && isVisible("defaultCost")}
              showSellable={showSellable && isVisible("sellable")}
              showSellingPrice={showSellable && isVisible("sellingPrice")}
              showAddOn={showSellable && isVisible("addOn")}
              showRecipe={isVisible("recipe")}
              showLastUpdated={isVisible("lastUpdated")}
              isSelected={selected.has(item.id)}
              onToggleSelect={selectable ? () => toggleOne(item.id) : undefined}
              select={
                <Checkbox
                  aria-label={`Select ${item.name}`}
                  checked={selected.has(item.id)}
                  onChange={() => toggleOne(item.id)}
                />
              }
              hasRecipe={linkedRecipeProductIds ? linkedRecipeProductIds.has(item.id) : undefined}
              onAddSupplier={suppliers && canEdit ? () => setSupplierTarget({ ids: [item.id], bulk: false }) : undefined}
            />
          ))}
        </TableBody>
      </Table>

      {/* Add supplier — single row (with primary toggle) or bulk (add only) */}
      {suppliers && (
        <AddSupplierDialog
          open={!!supplierTarget}
          onOpenChange={(o) => { if (!o) setSupplierTarget(null); }}
          itemIds={supplierTarget?.ids ?? []}
          suppliers={suppliers}
          allowPrimary={supplierTarget?.bulk === false}
          title={
            supplierTarget?.bulk
              ? `Add supplier to ${supplierTarget.ids.length} ingredient${supplierTarget.ids.length !== 1 ? "s" : ""}`
              : "Add supplier"
          }
          onDone={() => { if (supplierTarget?.bulk) setSelected(new Set()); }}
        />
      )}

      {/* Bulk delete — confirm first (rule/btn-danger-confirm) */}
      <Modal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} size="md">
        <ModalContent>
          <ModalHeader>
            Delete {n} {noun(n)}?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <Text>
                Deleted {noun(n)} no longer appear in lists. Recipes, purchases and stock history that use them
                keep their records.
              </Text>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleBulkDelete} isLoading={pending}>
                Delete {noun(n)}
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Bulk edit */}
      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} size="md">
        <ModalContent>
          <ModalHeader>
            Edit {n} {noun(n)}
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              {showCategory && categories.length > 0 && (
                <FormControl
                  label="Category"
                  htmlFor="bulk-category"
                  isInvalid={!!editError}
                  errorMessage={editError}
                >
                  <Select
                    id="bulk-category"
                    placeholder="Keep unchanged"
                    isFullWidth
                    isInvalid={!!editError}
                    value={editCategoryId}
                    onChange={(e) => { setEditCategoryId(e.target.value); setEditError(null); }}
                    options={[
                      { value: "", label: "Keep unchanged" },
                      { value: NONE, label: "Uncategorized" },
                      ...categories.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </FormControl>
              )}
              {showStationEdit && (
                <FormControl label="Station" htmlFor="bulk-station">
                  <Select
                    id="bulk-station"
                    placeholder="Keep unchanged"
                    isFullWidth
                    value={editStation}
                    onChange={(e) => { setEditStation(e.target.value); setEditError(null); }}
                    options={[{ value: "", label: "Keep unchanged" }, ...stationOptions]}
                  />
                </FormControl>
              )}
              {showLocation && (
                <FormControl
                  label="Station"
                  htmlFor="bulk-location"
                  isInvalid={!!editError && !(showCategory && categories.length > 0)}
                  errorMessage={showCategory && categories.length > 0 ? undefined : editError}
                >
                  <Select
                    id="bulk-location"
                    placeholder="Keep unchanged"
                    isFullWidth
                    value={editLocationId}
                    onChange={(e) => { setEditLocationId(e.target.value); setEditError(null); }}
                    options={[
                      { value: "", label: "Keep unchanged" },
                      { value: NONE, label: "No station" },
                      ...locations.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                </FormControl>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleBulkEdit} isLoading={pending}>
                Save changes
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
