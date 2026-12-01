"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormSection,
  Icon,
  Input,
  Text,
  Textarea,
  Tooltip,
  toast,
} from "@/pixel";
import { GripVertical, Trash2 } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { ItemQty } from "@/components/shared/item-qty";
import { unitOptionsForItem } from "@/lib/units";
import { createPurchaseRequest, updatePurchaseRequest } from "@/app/actions/purchasing";
import { ChecklistPicker } from "@/components/purchasing/checklist-picker";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type ItemStock = {
  id: string;
  name: string;
  unit: string;
  on_hand: number;
  reserved: number;
  type: string;
  purchase_unit?: string | null;
  item_unit_conversions?: { from_unit: string; factor: number; to_unit: string }[];
};

type RequestRow = {
  key: string;
  item_id: string | null;
  qty: string;
  unit: string | null;
};

function newRow(): RequestRow {
  return { key: crypto.randomUUID(), item_id: null, qty: "", unit: null };
}

type Props = {
  items: ItemStock[];
  requestId?: string;
  initialNote?: string;
  initialRows?: { item_id: string; qty: string; unit: string }[];
};

const NOTE_MAX = 500;

/**
 * Create or edit a purchase request (docs/patterns/Form.md): the item rows
 * (multi-pick, drag to reorder, qty + unit, current stock under each), a
 * note, then ghost Cancel · secondary Save as draft · primary Submit request.
 */
export function PurchaseRequestForm({ items, requestId, initialNote, initialRows }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState(initialNote ?? "");
  const [rows, setRows] = useState<RequestRow[]>(
    initialRows && initialRows.length > 0
      ? [...initialRows.map((r) => ({ key: crypto.randomUUID(), item_id: r.item_id, qty: r.qty, unit: r.unit })), newRow()]
      : [newRow()]
  );
  const [draftMode, setDraftMode] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function updateRow(key: string, patch: Partial<RequestRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  // Called when the multi-select picker confirms its selected item IDs.
  function handleMultiItemSelect(key: string, itemIds: string[]) {
    if (itemIds.length === 0) return;
    // Filter out items already used in other rows
    const otherUsed = new Set(rows.filter((r) => r.key !== key && r.item_id).map((r) => r.item_id!));
    const filtered = itemIds.filter((id) => !otherUsed.has(id));
    if (filtered.length === 0) return;
    const [first, ...rest] = filtered;
    const firstItem = items.find((i) => i.id === first);
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.key === key);
      const updated = prev.map((r) => (r.key === key ? { ...r, item_id: first, unit: firstItem?.unit ?? null } : r));
      const newRows = rest.map((id) => {
        const it = items.find((i) => i.id === id);
        return { ...newRow(), item_id: id, unit: it?.unit ?? null };
      });
      const next = [...updated.slice(0, idx + 1), ...newRows, ...updated.slice(idx + 1)];
      // Always keep a trailing empty row to add the next item.
      if (next[next.length - 1].item_id) next.push(newRow());
      return next;
    });
  }

  const sensors = useSensors(useSensor(PointerSensor));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setRows((prev) => {
        const oldIdx = prev.findIndex((r) => r.key === active.id);
        const newIdx = prev.findIndex((r) => r.key === over.id);
        return arrayMove(prev, oldIdx, newIdx);
      });
    }
  }

  function submit(asDraft: boolean) {
    setDraftMode(asDraft);
    setServerError(null);
    const payload = {
      note: note.trim() || undefined,
      items: rows
        .filter((r) => r.item_id)
        .map((r) => ({
          item_id: r.item_id!,
          qty: r.qty || undefined,
          unit: r.unit || undefined,
        })),
      draft: asDraft,
    };
    start(async () => {
      const res = requestId
        ? await updatePurchaseRequest(requestId, payload)
        : await createPurchaseRequest(payload);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(asDraft ? "Draft saved" : "Purchase request submitted");
      router.push(`/purchasing/requests/${res.id ?? requestId}`);
      router.refresh();
    });
  }

  return (
    <FormLayout
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Items to purchase">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
              {rows.map((row, idx) => {
                // Items already used in other rows (not this one)
                const usedItemIds = new Set(
                  rows.filter((r) => r.key !== row.key && r.item_id).map((r) => r.item_id!)
                );
                const isTrailingEmpty = !row.item_id && idx === rows.length - 1;
                return (
                  <RequestRowField
                    key={row.key}
                    id={row.key}
                    row={row}
                    index={idx}
                    canDrag={!isTrailingEmpty}
                    items={items.filter((i) => !usedItemIds.has(i.id) || i.id === row.item_id)}
                    onMultiItemSelect={(ids) => handleMultiItemSelect(row.key, ids)}
                    onQtyChange={(qty) => updateRow(row.key, { qty })}
                    onUnitChange={(unit) => updateRow(row.key, { unit })}
                    onRemove={rows.length > 1 ? () => removeRow(row.key) : undefined}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        </div>
      </FormSection>

      <FormSection>
        <FormControl label="Note" htmlFor="note" maxLength={NOTE_MAX} valueLength={note.length}>
          <Textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={NOTE_MAX}
            isFullWidth
          />
        </FormControl>
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="button" variant="secondary" isLoading={pending && draftMode} onClick={() => submit(true)}>
          Save as draft
        </Button>
        <Button type="submit" isLoading={pending && !draftMode}>
          Submit request
        </Button>
      </FormActions>
    </FormLayout>
  );
}

function RequestRowField({
  id,
  row,
  index,
  canDrag,
  items,
  onMultiItemSelect,
  onQtyChange,
  onUnitChange,
  onRemove,
}: {
  id: string;
  row: RequestRow;
  index: number;
  canDrag: boolean;
  items: ItemStock[];
  onMultiItemSelect: (ids: string[]) => void;
  onQtyChange: (qty: string) => void;
  onUnitChange: (unit: string) => void;
  onRemove?: () => void;
}) {
  const [itemOpen, setItemOpen] = useState(false);
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  function handleOpenChange(open: boolean) {
    // Opening pre-selects the row's item; closing without "Add" cancels.
    setPendingIds(open && row.item_id ? [row.item_id] : []);
    setItemOpen(open);
  }

  function toggleItem(itemId: string) {
    setPendingIds((prev) => (prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]));
  }

  function confirmSelection() {
    if (pendingIds.length > 0) onMultiItemSelect(pendingIds);
    setPendingIds([]);
    setItemOpen(false);
  }

  const selectedItem = items.find((i) => i.id === row.item_id) ?? null;
  // Include the item's custom conversion units (box, karton, …) in the picker.
  const units = selectedItem ? unitOptionsForItem(selectedItem) : [];
  const n = index + 1;

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        display: "flex",
        flexDirection: "column",
        gap: "var(--mp-spacing-1)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
        {canDrag ? (
          <Tooltip content="Drag to reorder">
            <Button
              type="button"
              variant="ghost"
              iconOnly
              aria-label={`Drag row ${n} to reorder`}
              {...attributes}
              {...listeners}
              tabIndex={-1}
              style={{ cursor: "grab", touchAction: "none", flexShrink: 0 }}
            >
              <Icon size="sm">
                <GripVertical />
              </Icon>
            </Button>
          </Tooltip>
        ) : (
          <span aria-hidden="true" style={{ width: "var(--mp-sizes-9)", flexShrink: 0 }} />
        )}

        <Text as="span" style={{ width: "var(--mp-spacing-6)", textAlign: "right", flexShrink: 0 }}>
          {n}.
        </Text>

        {/* Item picker — pick several, each fills its own row */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <ChecklistPicker
            ariaLabel={`Item, row ${n}`}
            placeholder="Item"
            label={selectedItem?.name ?? null}
            searchLabel="Search items"
            emptyText="No items found"
            isOpen={itemOpen}
            onOpenChange={handleOpenChange}
            options={items.map((i) => ({ value: i.id, label: i.name, description: i.type }))}
            checked={(v) => pendingIds.includes(v)}
            onToggle={toggleItem}
            footer={
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Button type="button" onClick={confirmSelection}>
                  {pendingIds.length > 0
                    ? `Add ${pendingIds.length} item${pendingIds.length > 1 ? "s" : ""}`
                    : "Add items"}
                </Button>
              </div>
            }
          />
        </div>

        {/* Qty */}
        <Input
          aria-label={`Qty, row ${n}`}
          inputMode="decimal"
          value={row.qty}
          onChange={(e) => onQtyChange(cleanDecimal(e.target.value))}
          style={{ width: "var(--mp-spacing-24)", flexShrink: 0 }}
        />

        {/* Unit */}
        <div style={{ width: "var(--mp-spacing-32)", flexShrink: 0 }}>
          <Autocomplete
            aria-label={`Unit, row ${n}`}
            placeholder="Unit"
            value={row.unit}
            onChange={(v) => v && onUnitChange(v)}
            isSearchable={false}
            isDisabled={!selectedItem}
            options={units.map((u) => ({ value: u, label: u }))}
          />
        </div>

        {/* Remove */}
        {onRemove ? (
          <Tooltip content="Remove item">
            <Button type="button" variant="ghost" iconOnly aria-label={`Remove row ${n}`} onClick={onRemove}>
              <Icon size="sm">
                <Trash2 />
              </Icon>
            </Button>
          </Tooltip>
        ) : (
          <span aria-hidden="true" style={{ width: "var(--mp-sizes-9)", flexShrink: 0 }} />
        )}
      </div>

      {/* Current stock — rolled up to the largest packaging unit, independent
          of the row's chosen unit. */}
      {selectedItem && (
        <Text
          size="body-small"
          style={{
            color: "var(--mp-colors-text-secondary)",
            paddingLeft: "calc(var(--mp-sizes-9) + var(--mp-spacing-6) + var(--mp-spacing-4))",
          }}
        >
          On hand:{" "}
          <ItemQty baseValue={Number(selectedItem.on_hand)} unit={selectedItem.unit} conversions={selectedItem.item_unit_conversions} />
          {" · "}Reserved:{" "}
          <ItemQty baseValue={Number(selectedItem.reserved)} unit={selectedItem.unit} conversions={selectedItem.item_unit_conversions} />
          {" · "}Available:{" "}
          <ItemQty
            baseValue={Number(selectedItem.on_hand) - Number(selectedItem.reserved)}
            unit={selectedItem.unit}
            conversions={selectedItem.item_unit_conversions}
          />
        </Text>
      )}
    </div>
  );
}
