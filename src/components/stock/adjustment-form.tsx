"use client";

import { useState, useTransition, type HTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormSection,
  StickyActionBar,
  Icon,
  Input,
  Radio,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tooltip,
  toast,
} from "@/pixel";
import { CircleMinus, GripVertical } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { parseDecimal, unitOptionsForItem, convertToItemUnit } from "@/lib/units";
import { ItemQty } from "@/components/shared/item-qty";
import { ItemMultiPicker } from "@/components/stock/item-multi-picker";
import { ErrorCaption, ITEM_TYPE_LABEL, Muted } from "@/components/stock/stock-ui";
import type { UnitCode } from "@/lib/supabase/types";
import { createStockAdjustment } from "@/app/actions/stock";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, arrayMove, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Item = {
  id: string;
  name: string;
  brand: string | null;
  unit: string;
  type: string;
  on_hand: number;
  purchase_unit: string | null;
  purchase_unit_qty: number | null;
  item_unit_conversions: { from_unit: string; factor: number; to_unit: string }[];
};

type Row = { key: string; item_id: string | null; qty: string; unit: string | null };

const IN_REASONS = ["Initial stock", "Restock", "Correction", "Other"];

const OUT_REASONS = ["Wastage / spoilage", "Expired", "Sample / testing", "Correction", "Other"];

function today() {
  return new Date().toISOString().slice(0, 10);
}

function newRow(): Row {
  return { key: crypto.randomUUID(), item_id: null, qty: "", unit: null };
}

export function AdjustmentForm({ items }: { items: Item[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const [date, setDate] = useState(today());
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const [errors, setErrors] = useState<{ reason?: string; items?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const reasons = direction === "in" ? IN_REASONS : OUT_REASONS;

  function handleDirectionChange(d: "in" | "out") {
    setDirection(d);
    setReason(""); // reset reason when direction changes
  }

  function removeRow(key: string) {
    setRows((p) => {
      const filtered = p.filter((r) => r.key !== key);
      if (filtered.length === 0) return [newRow()];
      return filtered;
    });
  }

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((p) => p.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setErrors((x) => ({ ...x, items: undefined }));
  }

  function handleMultiItemSelect(key: string, itemIds: string[]) {
    if (itemIds.length === 0) return;
    const otherUsed = new Set(rows.filter((r) => r.key !== key && r.item_id).map((r) => r.item_id!));
    const filtered = itemIds.filter((id) => !otherUsed.has(id));
    if (filtered.length === 0) return;
    const [first, ...rest] = filtered;
    const firstItem = items.find((i) => i.id === first);
    updateRow(key, { item_id: first, unit: firstItem?.unit ?? null });
    if (rest.length > 0) {
      setRows((prev) => {
        const idx = prev.findIndex((r) => r.key === key);
        const newRows = rest.map((id) => {
          const it = items.find((i) => i.id === id);
          return { ...newRow(), item_id: id, unit: it?.unit ?? null } as Row;
        });
        const updated = [...prev.slice(0, idx + 1), ...newRows, ...prev.slice(idx + 1)];
        const last = updated[updated.length - 1];
        if (last.item_id) updated.push(newRow());
        return updated;
      });
    } else {
      setRows((prev) => {
        const last = prev[prev.length - 1];
        if (last.item_id) return [...prev, newRow()];
        return prev;
      });
    }
  }

  // DnD setup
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

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    const validRows = rows.filter((r) => r.item_id && r.qty && r.unit);
    const next: typeof errors = {};
    if (!validRows.length) next.items = "You must add at least one item with a quantity";
    if (!reason) next.reason = "You must select reason";
    setErrors(next);
    if (next.items || next.reason) return;

    start(async () => {
      const res = await createStockAdjustment({
        direction,
        reason,
        adjustment_date: date,
        items: validRows.map((r) => ({
          item_id: r.item_id!,
          qty: parseDecimal(r.qty),
          unit: r.unit!,
        })),
      });

      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(`Stock ${direction} recorded`);
      router.push("/stock/adjustments");
      router.refresh();
    });
  }

  return (
    <FormLayout onSubmit={submit} isFullWidth>
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <div style={{ maxWidth: "var(--form-max-width)" }}>
        <FormSection title="Details">
          <FormControl label="Date" htmlFor="adj-date" isRequired>
            <DatePicker id="adj-date" value={date} onChange={setDate} />
          </FormControl>

          <FormControl label="Direction">
            <div style={{ display: "flex", gap: "var(--mp-spacing-6)" }}>
              {(["in", "out"] as const).map((d) => (
                <Radio
                  key={d}
                  name="direction"
                  value={d}
                  label={d === "in" ? "Stock in" : "Stock out"}
                  checked={direction === d}
                  onChange={() => handleDirectionChange(d)}
                />
              ))}
            </div>
          </FormControl>

          <FormControl
            label="Reason"
            htmlFor="adj-reason"
            isRequired
            isInvalid={!!errors.reason}
            errorMessage={errors.reason}
            helpText={reason === "Initial stock" ? "Use this only for items that have no existing stock." : undefined}
          >
            <Select
              id="adj-reason"
              placeholder="Reason"
              isFullWidth
              isInvalid={!!errors.reason}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErrors((x) => ({ ...x, reason: undefined }));
              }}
              options={reasons.map((r) => ({ value: r, label: r }))}
            />
          </FormControl>
        </FormSection>
      </div>

      <FormSection title="Items">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>  {/* outside the <table>: it renders a hidden live-region <div> */}
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell aria-label="Reorder" className="pxl-datatable__handle" />
              <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
              <TableHeaderCell>Item</TableHeaderCell>
              {/* What there is now, beside what it becomes (New on hand). */}
              <TableHeaderCell align="right">On hand</TableHeaderCell>
              {/* The qty field and its unit side by side, both narrow. */}
              <TableHeaderCell>Qty</TableHeaderCell>
              <TableHeaderCell align="right">New on hand</TableHeaderCell>
              {/* Columns at their content width; the spacer takes the rest (packed). */}
              <TableHeaderCell aria-hidden="true" style={{ width: "100%" }} />
              <TableHeaderCell aria-label="Remove" />
            </TableRow>
          </TableHead>
          <TableBody>
              <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
                {rows.map((row, idx) => {
                  const isTrailingEmpty = !row.item_id && idx === rows.length - 1;
                  return (
                    <AdjustmentRowField
                      key={row.key}
                      id={row.key}
                      row={row}
                      index={idx}
                      canDrag={!isTrailingEmpty}
                      direction={direction}
                      items={items.filter(
                        (i) => !rows.some((r) => r.key !== row.key && r.item_id === i.id) || i.id === row.item_id,
                      )}
                      onMultiItemSelect={(ids) => handleMultiItemSelect(row.key, ids)}
                      onQtyChange={(qty) => updateRow(row.key, { qty })}
                      onUnitChange={(unit) => updateRow(row.key, { unit })}
                      onRemove={rows.length > 1 ? () => removeRow(row.key) : undefined}
                    />
                  );
                })}
              </SortableContext>
          </TableBody>
        </Table>
        </DndContext>
        {errors.items && <ErrorCaption>{errors.items}</ErrorCaption>}
      </FormSection>

      {/* Pinned to the bottom while the item list scrolls. */}
      <StickyActionBar>
        <FormActions>
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" isLoading={pending}>
            Save
          </Button>
        </FormActions>
      </StickyActionBar>
    </FormLayout>
  );
}

function AdjustmentRowField({
  id,
  row,
  index,
  canDrag,
  direction,
  items,
  onMultiItemSelect,
  onQtyChange,
  onUnitChange,
  onRemove,
}: {
  id: string;
  row: Row;
  index: number;
  canDrag: boolean;
  direction: "in" | "out";
  items: Item[];
  onMultiItemSelect: (ids: string[]) => void;
  onQtyChange: (qty: string) => void;
  onUnitChange: (unit: string) => void;
  onRemove?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  // React 19 passes `ref` as a plain prop; TableRow spreads it onto the <tr>.
  const rowRef = { ref: setNodeRef } as unknown as HTMLAttributes<HTMLTableRowElement>;

  const selectedItem = items.find((i) => i.id === row.item_id) ?? null;
  const units = selectedItem ? unitOptionsForItem(selectedItem) : [];

  const qtyNum = parseDecimal(row.qty);
  const newOnHand =
    selectedItem && row.unit && !isNaN(qtyNum) && qtyNum > 0
      ? (() => {
          const delta = convertToItemUnit(qtyNum, row.unit as UnitCode, selectedItem);
          return direction === "in" ? selectedItem.on_hand + delta : selectedItem.on_hand - delta;
        })()
      : null;

  return (
    <TableRow
      {...rowRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
    >
      <TableCell className="pxl-datatable__handle">
        {canDrag ? (
          <Tooltip content="Drag to reorder">
            <Button
              type="button"
              variant="ghost"
              iconOnly
              {...attributes}
              {...listeners}
              aria-label="Drag to reorder"
              tabIndex={-1}
              style={{ cursor: "grab", touchAction: "none" }}
            >
              <Icon size="sm">
                <GripVertical />
              </Icon>
            </Button>
          </Tooltip>
        ) : null}
      </TableCell>

      <TableCell align="right" className="pxl-datatable__index pxl-datatable__td--field-align">
        <Muted>{index + 1}.</Muted>
      </TableCell>

      <TableCell>
        <ItemMultiPicker
          items={items}
          value={row.item_id}
          onConfirm={onMultiItemSelect}
          typeLabel={(t) => ITEM_TYPE_LABEL[t] ?? t}
          ariaLabel={`Item ${index + 1}`}
        />
      </TableCell>

      <TableCell align="right" className="pxl-datatable__td--nowrap pxl-datatable__td--field-align">
        {selectedItem ? (
          <ItemQty baseValue={selectedItem.on_hand} unit={selectedItem.unit} conversions={selectedItem.item_unit_conversions} />
        ) : (
          "—"
        )}
      </TableCell>

      <TableCell>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
          {/* A number field: narrow, not a full text column. */}
          <div style={{ width: 112, flexShrink: 0 }}>
            <Input
              aria-label={`Quantity ${index + 1}`}
              inputMode="decimal"
              autoComplete="off"
              value={row.qty}
              onChange={(e) => onQtyChange(cleanDecimal(e.target.value))}
              isFullWidth
            />
          </div>
          <div style={{ flexShrink: 0, width: "var(--mp-sizes-22)" }}>
            <Select
              aria-label={`Unit ${index + 1}`}
              placeholder="Unit"
              disabled={!selectedItem}
              value={row.unit ?? ""}
              onChange={(e) => onUnitChange(e.target.value)}
              options={units.map((u) => ({ value: u, label: u }))}
              isFullWidth
            />
          </div>
        </div>
      </TableCell>

      <TableCell align="right" className="pxl-datatable__td--nowrap pxl-datatable__td--field-align">
        {newOnHand != null && selectedItem ? (
          <ItemQty baseValue={newOnHand} unit={selectedItem.unit} conversions={selectedItem.item_unit_conversions} />
        ) : (
          "—"
        )}
      </TableCell>

      <TableCell aria-hidden="true" />

      <TableCell>
        {onRemove ? (
          <Tooltip content="Remove">
            <Button type="button" variant="ghost" iconOnly aria-label="Remove" onClick={onRemove}>
              <Icon size="sm">
                <CircleMinus />
              </Icon>
            </Button>
          </Tooltip>
        ) : null}
      </TableCell>
    </TableRow>
  );
}
