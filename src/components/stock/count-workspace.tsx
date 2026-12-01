"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/pixel";
import { Check, Play, Plus, Printer, Save, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { convert, convertToItemUnit, formatNum, parseDecimal, unitOptionsForItem } from "@/lib/units";
import { Button } from "@/pixel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { QuantityCalculatorInput } from "@/components/stock/quantity-calculator-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Qty } from "@/components/shared/qty";
import {
  addStockCountItems,
  finishStockCount,
  getStockCountOptions,
  saveStockCountDraft,
  startStockCount,
  type AddedCountItem,
  type StockCountItemOption,
} from "@/app/actions/stock";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CompletedCountTable } from "@/components/stock/completed-count-table";

type CountStatus = "draft" | "counting" | "completed";

type CountItem = {
  id: string;
  item_id: string;
  qty_system: number;
  qty_counted: number | null;
  unit: string;
  unopened_qty: number | null;
  unopened_unit: string | null;
  in_use_qty: number | null;
  in_use_unit: string | null;
  note: string | null;
  item: {
    name: string;
    brand: string | null;
    type: string;
    unit: string;
    purchase_unit: string | null;
    purchase_unit_qty: number | null;
    item_unit_conversions: { from_unit: string; factor: number; to_unit: string }[];
  } | null;
};

const TYPE_LABEL: Record<string, string> = {
  ingredient: "Ingredient",
  supply: "Asset",
  product: "Product",
  prep_item: "Prep item",
};

type CountWorkspaceProps = {
  count: {
    id: string;
    status: CountStatus;
    note: string | null;
    started_at: string | null;
    completed_at: string | null;
  };
  items: CountItem[];
  canEdit: boolean;
  /** Read-only "view details" mode — shows values only, no editing/actions. */
  viewOnly?: boolean;
};

type RowState = CountItem & {
  qty_counted_text: string;
  unopened_qty_text: string;
  unopened_unit: string;
  in_use_qty_text: string;
  in_use_unit: string;
  note_text: string;
};

function toPayload(id: string, note: string, rows: RowState[]) {
  return {
    id,
    note: note.trim() || undefined,
    items: rows.map((row) => ({
      item_id: row.item_id,
      qty_counted:
        row.qty_counted_text.trim() === "" ? null : parseDecimal(row.qty_counted_text),
      unit: row.unit,
      unopened_qty:
        row.unopened_qty_text.trim() === "" ? null : parseDecimal(row.unopened_qty_text),
      unopened_unit: row.unopened_unit,
      in_use_qty:
        row.in_use_qty_text.trim() === "" ? null : parseDecimal(row.in_use_qty_text),
      in_use_unit: row.in_use_unit,
      note: row.note_text.trim() || undefined,
    })),
  };
}

function baseUnit(row: RowState) {
  return row.item?.unit ?? row.unit;
}

function systemQtyForSelectedUnit(row: RowState) {
  return convert(Number(row.qty_system), baseUnit(row), row.unit) ?? Number(row.qty_system);
}

function unitOptions(row: RowState) {
  return unitOptionsForItem({
    unit: baseUnit(row),
    purchase_unit: row.item?.purchase_unit,
    item_unit_conversions: row.item?.item_unit_conversions,
  });
}

function toBaseQty(row: RowState, rawQty: string, unit: string) {
  if (rawQty.trim() === "") return 0;
  const qty = parseDecimal(rawQty);
  if (!Number.isFinite(qty)) return 0;
  return convertToItemUnit(qty, unit, {
    unit: baseUnit(row),
    purchase_unit: row.item?.purchase_unit,
    purchase_unit_qty: row.item?.purchase_unit_qty,
    item_unit_conversions: row.item?.item_unit_conversions,
  });
}

function fromBaseQty(row: RowState, qty: number, unit: string) {
  if (unit === baseUnit(row)) return qty;
  const converted = convert(qty, baseUnit(row), unit);
  if (converted != null) return converted;
  if (row.item?.purchase_unit === unit && row.item.purchase_unit_qty) {
    return qty / Number(row.item.purchase_unit_qty);
  }
  return qty;
}

function cleanQty(value: number) {
  return Number.isFinite(value) ? String(Number(value.toFixed(4))) : "";
}

function updateSplitRow(row: RowState, patch: Partial<RowState>) {
  const next = { ...row, ...patch };
  const hasSplit = next.unopened_qty_text.trim() !== "" || next.in_use_qty_text.trim() !== "";
  if (!hasSplit) return { ...next, qty_counted_text: "" };

  const baseTotal =
    toBaseQty(next, next.unopened_qty_text, next.unopened_unit) +
    toBaseQty(next, next.in_use_qty_text, next.in_use_unit);
  return {
    ...next,
    qty_counted_text: cleanQty(fromBaseQty(next, baseTotal, next.unit)),
  };
}

function toRowState(item: CountItem): RowState {
  const hasStoredSplit = item.unopened_qty != null || item.in_use_qty != null;
  return {
    ...item,
    qty_counted_text: item.qty_counted == null ? "" : String(item.qty_counted),
    unopened_qty_text:
      item.unopened_qty == null
        ? hasStoredSplit || item.qty_counted == null
          ? ""
          : String(item.qty_counted)
        : String(item.unopened_qty),
    unopened_unit:
      item.unopened_unit ??
      (hasStoredSplit || item.qty_counted == null ? item.item?.purchase_unit : item.unit) ??
      item.unit,
    in_use_qty_text: item.in_use_qty == null ? "" : String(item.in_use_qty),
    in_use_unit: item.in_use_unit ?? item.item?.unit ?? item.unit,
    note_text: item.note ?? "",
  };
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

export function CountWorkspace({ count, items, canEdit, viewOnly = false }: CountWorkspaceProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState(count.note ?? "");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<RowState[]>(() => items.map(toRowState));
  const [addOpen, setAddOpen] = useState(false);

  const isCompleted = count.status === "completed";
  const isCounting = count.status === "counting";
  const readOnly = isCompleted || viewOnly; // completed, or an explicit "view details"
  const canInput = canEdit && isCounting && !isCompleted && !viewOnly;
  const missingCount = rows.some((row) => row.qty_counted_text.trim() === "");
  const countedRows = rows.filter((row) => row.qty_counted_text.trim() !== "").length;
  const visibleRows = rows.filter((row) => (row.item?.name ?? "").toLowerCase().includes(q.toLowerCase()));

  const totals = useMemo(() => {
    let positive = 0;
    let negative = 0;
    for (const row of rows) {
      if (row.qty_counted_text.trim() === "") continue;
      const counted = parseDecimal(row.qty_counted_text);
      if (!Number.isFinite(counted)) continue;
      const variance = counted - systemQtyForSelectedUnit(row);
      if (variance > 0) positive += 1;
      if (variance < 0) negative += 1;
    }
    return { positive, negative };
  }, [rows]);

  function updateRow(itemId: string, patch: Partial<RowState>) {
    setRows((prev) =>
      prev.map((row) => (row.item_id === itemId ? { ...row, ...patch } : row))
    );
  }

  function updateSplit(itemId: string, patch: Partial<RowState>) {
    setRows((prev) =>
      prev.map((row) => (row.item_id === itemId ? updateSplitRow(row, patch) : row))
    );
  }

  function handleItemsAdded(added: AddedCountItem[]) {
    setRows((prev) => [...prev, ...added.map((item) => toRowState(item as CountItem))]);
    router.refresh();
  }

  function handleStart() {
    startTransition(async () => {
      const res = await startStockCount(count.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Counting started");
      router.refresh();
    });
  }

  function handleSave() {
    startTransition(async () => {
      const res = await saveStockCountDraft(toPayload(count.id, note, rows));
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Draft saved");
      router.refresh();
    });
  }

  function handleFinish() {
    if (missingCount) {
      toast.error("Enter counted qty for every item before finishing");
      return;
    }

    startTransition(async () => {
      const res = await finishStockCount(toPayload(count.id, note, rows));
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Counting finished — on hand updated");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap justify-end gap-2">
        {!readOnly && (
          <Button type="button" variant="secondary" onClick={() => window.print()}>
            <Printer className="size-4" /> Print stock cards
          </Button>
        )}
        {canEdit && count.status === "draft" && (
          <Button type="button" onClick={handleStart} isDisabled={pending}>
            <Play className="size-4" /> {pending ? "Starting..." : "Start counting"}
          </Button>
        )}
        {canEdit && !readOnly && (
          <Button type="button" variant="secondary" onClick={() => setAddOpen(true)} isDisabled={pending}>
            <Plus className="size-4" /> Add items
          </Button>
        )}
        {canInput && (
          <>
            <Button type="button" variant="secondary" onClick={handleSave} isDisabled={pending}>
              <Save className="size-4" /> {pending ? "Saving..." : "Save draft"}
            </Button>
            <Button type="button" onClick={handleFinish} isDisabled={pending}>
              <Check className="size-4" /> {pending ? "Finishing..." : "Finish counting"}
            </Button>
          </>
        )}
      </div>

      {canEdit && !readOnly && (
        <AddCountItemsDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          countId={count.id}
          existingItemIds={rows.map((row) => row.item_id)}
          onAdded={handleItemsAdded}
        />
      )}

      <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Progress" value={`${countedRows}/${rows.length} items`} />
        <StatCard label="Positive variance" value={`${totals.positive} items`} />
        <StatCard label="Negative variance" value={`${totals.negative} items`} />
      </div>

      {!readOnly && !isCounting && (
        <div className="no-print rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
          Print the stock cards first, then start counting to unlock quantity inputs and capture the start timestamp.
        </div>
      )}

      {(canInput || note.trim() !== "") && (
        <div className="no-print space-y-2">
          <label htmlFor="global-note" className="text-sm font-medium">
            Global note
          </label>
          <Textarea
            id="global-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={!canInput}
            maxLength={500}
            rows={2}
          />
        </div>
      )}

      {!readOnly && (
        <div className="no-print flex justify-end">
          <Input
            placeholder="Search items..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full sm:w-56"
          />
        </div>
      )}

      {readOnly ? (
        <CompletedCountTable items={items} canEdit={isCompleted && canEdit} />
      ) : (
      <div className="no-print table-outer overflow-x-auto rounded-lg border">
        <Table className="w-auto min-w-full table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[240px]">Item</TableHead>
              <TableHead className="w-[160px] text-right">System qty</TableHead>
              <TableHead className="w-[260px]">Counted qty</TableHead>
              <TableHead className="w-[260px]">In-use qty</TableHead>
              <TableHead className="w-[160px] text-right">Variance</TableHead>
              <TableHead className="w-[160px]">Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">
                  No matching items.
                </TableCell>
              </TableRow>
            )}
            {visibleRows.map((row) => {
              const units = unitOptions(row);
              const systemQty = systemQtyForSelectedUnit(row);
              const counted =
                row.qty_counted_text.trim() === "" ? null : parseDecimal(row.qty_counted_text);
              const variance =
                counted != null && Number.isFinite(counted)
                  ? counted - systemQty
                  : null;

              return (
                <TableRow key={row.id}>
                  <TableCell className="min-w-56 font-medium truncate">
                    {row.item?.name ?? "Deleted item"}
                    {row.item?.brand && <span className="block text-xs font-normal text-muted-foreground truncate">{row.item.brand}</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Qty value={systemQty} unit={row.unit} auto={false} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="min-w-32 flex-1">
                        <QuantityCalculatorInput
                          min="0"
                          step="any"
                          value={row.unopened_qty_text}
                          onValueChange={(value) =>
                            updateSplit(row.item_id, { unopened_qty_text: value })
                          }
                          disabled={!canInput}
                          className="text-right"
                        />
                      </div>
                      {canInput && units.length > 1 ? (
                        <Select
                          value={row.unopened_unit}
                          onValueChange={(unit) => updateSplit(row.item_id, { unopened_unit: unit })}
                        >
                          <SelectTrigger className="w-20 shrink-0">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {units.map((unit) => (
                              <SelectItem key={unit} value={unit}>
                                {unit}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="w-20 shrink-0 text-left text-sm text-muted-foreground">
                          {row.unopened_unit}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="min-w-32 flex-1">
                        <QuantityCalculatorInput
                          min="0"
                          step="any"
                          value={row.in_use_qty_text}
                          onValueChange={(value) =>
                            updateSplit(row.item_id, { in_use_qty_text: value })
                          }
                          disabled={!canInput}
                          className="text-right"
                        />
                      </div>
                      {canInput && units.length > 1 ? (
                        <Select
                          value={row.in_use_unit}
                          onValueChange={(unit) => updateSplit(row.item_id, { in_use_unit: unit })}
                        >
                          <SelectTrigger className="w-20 shrink-0">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {units.map((unit) => (
                              <SelectItem key={unit} value={unit}>
                                {unit}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="w-20 shrink-0 text-left text-sm text-muted-foreground">
                          {row.in_use_unit}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {variance == null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span
                        className={cn(
                          "font-medium",
                          variance > 0
                            ? "text-green-600 dark:text-green-400"
                            : variance < 0
                              ? "text-destructive"
                              : "text-muted-foreground"
                        )}
                      >
                        {variance > 0 ? "+" : ""}
                        {formatNum(variance)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Textarea
                      value={row.note_text}
                      onChange={(e) => updateRow(row.item_id, { note_text: e.target.value })}
                      disabled={!canInput}
                      maxLength={300}
                      rows={1}
                      className="min-h-9 resize-none"
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      )}

      <div className="hidden print:block">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold">Stock Cards</h1>
          <p className="text-sm text-muted-foreground">
            {count.started_at ? `Started ${formatDateTime(count.started_at)}` : "Not started"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {rows.map((row) => (
            <div key={row.id} className="break-inside-avoid rounded-lg border p-4">
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{row.item?.name ?? "Deleted item"}</h2>
                  {row.item?.brand && <p className="text-sm text-muted-foreground">{row.item.brand}</p>}
                  <p className="text-sm text-muted-foreground">Unit: {row.unit}</p>
                </div>
                <div className="text-right text-sm">
                  <div className="text-muted-foreground">System qty</div>
                  <div className="font-medium">{formatNum(systemQtyForSelectedUnit(row))} {row.unit}</div>
                </div>
              </div>
              <div className="space-y-5 text-sm">
                <div className="border-b pb-5">Counted qty:</div>
                <div className="border-b pb-5">In-use qty:</div>
                <div className="border-b pb-5">Counter:</div>
                <div className="border-b pb-5">Note:</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: white !important;
          }
        }
      `}</style>
    </div>
  );
}


function AddCountItemsDialog({
  open,
  onOpenChange,
  countId,
  existingItemIds,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  countId: string;
  existingItemIds: string[];
  onAdded: (items: AddedCountItem[]) => void;
}) {
  const [loading, startLoad] = useTransition();
  const [saving, startSave] = useTransition();
  const [options, setOptions] = useState<StockCountItemOption[] | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  // Item options are fetched lazily the first time the dialog is opened.
  useEffect(() => {
    if (!open || options != null) return;
    startLoad(async () => {
      const res = await getStockCountOptions();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setOptions(res.items);
    });
  }, [open, options]);

  function close() {
    setQuery("");
    setSelected(new Set());
    onOpenChange(false);
  }

  const alreadyIn = new Set(existingItemIds);
  const available = (options ?? []).filter((item) => !alreadyIn.has(item.id));
  const q = query.trim().toLowerCase();
  const filtered = available.filter((item) => !q || item.name.toLowerCase().includes(q));

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function submit() {
    if (selected.size === 0) {
      toast.error("Select at least one item to add");
      return;
    }
    startSave(async () => {
      const res = await addStockCountItems({
        id: countId,
        items: [...selected].map((item_id) => ({ item_id })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`${res.items.length} item${res.items.length !== 1 ? "s" : ""} added to this count`);
      onAdded(res.items);
      close();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add items to this count</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search items..."
              className="pl-9"
            />
          </div>

          <div className="max-h-80 overflow-y-auto rounded-lg border">
            {loading && options == null ? (
              <p className="p-6 text-center text-sm text-muted-foreground">Loading items...</p>
            ) : filtered.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No items available to add.
              </p>
            ) : (
              filtered.map((item) => (
                <label
                  key={item.id}
                  className="flex cursor-pointer items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/50"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(item.id)}
                    onChange={() => toggle(item.id)}
                    className="size-4 rounded border-border"
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {item.name}
                    {item.brand && (
                      <span className="block text-xs font-normal text-muted-foreground truncate">
                        {item.brand}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {TYPE_LABEL[item.type] ?? item.type} · {item.unit}
                  </span>
                </label>
              ))
            )}
          </div>

          <p className="text-sm text-muted-foreground">{selected.size} selected</p>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={close} isDisabled={saving}>
            Cancel
          </Button>
          <Button type="button" onClick={submit} isDisabled={saving || selected.size === 0}>
            {saving ? "Adding..." : "Add items"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
