"use client";
import { ItemsCommentsSection } from "@/components/shared/items-comments-section";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  StickyActionBar,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  toast,
  useProgressiveRows,
} from "@/pixel";
import { formatDateTime } from "@/lib/format";
import { convert, convertToItemUnit, formatNum, parseDecimal, unitOptionsForItem } from "@/lib/units";
import { QuantityCalculatorInput } from "@/components/stock/quantity-calculator-input";
import { Qty } from "@/components/shared/qty";
import {
  addStockCountItems,
  finishStockCount,
  getStockCountOptions,
  saveStockCountDraft,
  startStockCount,
  type AddedCountItem,
} from "@/app/actions/stock";
import { CompletedCountTable } from "@/components/stock/completed-count-table";
import { AddCountItemsModal } from "@/components/stock/add-count-items-modal";
import {
  ErrorCaption,
  Muted,
  SignedText,
  ITEM_TYPE_LABEL,
  SubLine,
  SummaryField,
  SummaryGrid,
  type CountStatus,
} from "@/components/stock/stock-ui";
import { PrintStockCards } from "@/components/stock/print-stock-cards";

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

type CountWorkspaceProps = {
  /** The Comments tab's content. */
  comments?: React.ReactNode;
  commentCount?: number;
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
  /** The record's summary fields (created, started, …), drawn first in the summary grid. */
  summary?: ReactNode;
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

export function UnitField({
  units,
  value,
  canPick,
  label,
  onChange,
}: {
  units: string[];
  value: string;
  canPick: boolean;
  label: string;
  onChange: (unit: string) => void;
}) {
  // Viewing: the unit as text. Counting: always the unit field (an
  // Autocomplete), even with only one unit to pick (owner).
  if (!canPick) {
    return (
      <span style={{ flexShrink: 0, minWidth: "var(--mp-sizes-12)" }}>
        <Muted>{value}</Muted>
      </span>
    );
  }
  const options = units.includes(value) || !value ? units : [value, ...units];
  return (
    <div style={{ flexShrink: 0, width: "var(--mp-sizes-22)" }}>
      <Select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={options.map((unit) => ({ value: unit, label: unit }))}
        isFullWidth
      />
    </div>
  );
}

/**
 * The working part of a cycle count's detail page: the live summary
 * (progress, variances), the counted quantities per item, and the workflow
 * actions in the footer — Print stock cards, Add items, Start counting, Save
 * draft, Finish counting.
 */
export function CountWorkspace({ count, items, canEdit, viewOnly = false, summary, comments, commentCount = 0 }: CountWorkspaceProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // The count's note is kept as it is; there is no note field any more (owner).
  const note = count.note ?? "";
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<RowState[]>(() => items.map(toRowState));
  const [addOpen, setAddOpen] = useState(false);
  const [showMissing, setShowMissing] = useState(false);

  const isCompleted = count.status === "completed";
  const isCounting = count.status === "counting";
  const readOnly = isCompleted || viewOnly; // completed, or an explicit "view details"
  const canInput = canEdit && isCounting && !isCompleted && !viewOnly;
  const missingCount = rows.some((row) => row.qty_counted_text.trim() === "");
  const countedRows = rows.filter((row) => row.qty_counted_text.trim() !== "").length;
  const visibleRows = rows.filter((row) => (row.item?.name ?? "").toLowerCase().includes(q.toLowerCase()));
  const { visibleRows: pageRows, wrap: progressive } = useProgressiveRows(visibleRows, { noun: "items", fill: true });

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
    setRows((prev) => prev.map((row) => (row.item_id === itemId ? { ...row, ...patch } : row)));
  }

  function updateSplit(itemId: string, patch: Partial<RowState>) {
    setRows((prev) => prev.map((row) => (row.item_id === itemId ? updateSplitRow(row, patch) : row)));
  }

  function handleItemsAdded(added: AddedCountItem[]) {
    setRows((prev) => [...prev, ...added.map((item) => toRowState(item as CountItem))]);
    router.refresh();
  }

  function handleStart() {
    startTransition(async () => {
      const res = await startStockCount(count.id);
      if (!res.ok) {
        // A workflow step failed on the server: no field to show it under.
        toast.error(res.error); // pixel-police-allow-toast-error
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
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Draft saved");
      router.refresh();
    });
  }

  function handleFinish() {
    if (missingCount) {
      setShowMissing(true);
      return;
    }
    setShowMissing(false);

    startTransition(async () => {
      const res = await finishStockCount(toPayload(count.id, note, rows));
      if (!res.ok) {
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Counting finished — on hand updated");
      router.refresh();
    });
  }

  const hasActions = canEdit && !readOnly;
  const canStart = canEdit && count.status === "draft";

  return (
    <>
      <SummaryGrid>
        {summary}
        <SummaryField label="Progress">{`${countedRows}/${rows.length} items`}</SummaryField>
        <SummaryField label="Positive variance">{`${totals.positive} items`}</SummaryField>
        <SummaryField label="Negative variance">{`${totals.negative} items`}</SummaryField>
      </SummaryGrid>

      {!readOnly && !isCounting && (
        <Banner variant="info">
          Print the stock cards first, then start counting to unlock quantity inputs and capture the start timestamp.
        </Banner>
      )}


      <ItemsCommentsSection
        comments={comments}
        commentCount={commentCount}
        toolbar={
          readOnly ? undefined : (
            // Search, then the button at the far right in tertiary (owner rule).
            <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-3)" }}>
              <Input
                variant="search"
                aria-label="Search items"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onClear={() => setQ("")}
              />
              {hasActions && (
                <Button type="button" variant="tertiary" onClick={() => setAddOpen(true)}>
                  Add items
                </Button>
              )}
            </div>
          )
        }
      >
        {readOnly ? (
          <CompletedCountTable items={items} canEdit={isCompleted && canEdit} />
        ) : visibleRows.length === 0 ? (
          <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
            No matching items.
          </Text>
        ) : (
          progressive(
<Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Item</TableHeaderCell>
                  <TableHeaderCell align="right">System qty</TableHeaderCell>
                  <TableHeaderCell>Counted qty</TableHeaderCell>
                  <TableHeaderCell>In-use qty</TableHeaderCell>
                  <TableHeaderCell align="right">Variance</TableHeaderCell>
                  {/* The note takes the width the number fields leave. */}
                  <TableHeaderCell style={{ width: "100%" }}>Note</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((row) => {
                  const units = unitOptions(row);
                  const systemQty = systemQtyForSelectedUnit(row);
                  const counted = row.qty_counted_text.trim() === "" ? null : parseDecimal(row.qty_counted_text);
                  const variance = counted != null && Number.isFinite(counted) ? counted - systemQty : null;
                  const name = row.item?.name ?? "Deleted item";
                  const missing = showMissing && counted == null;

                  return (
                    <TableRow key={row.id}>
                      <TableCell className={`pxl-datatable__td--nowrap${canInput ? " pxl-datatable__td--field-align" : ""}`}>
                        <span style={{ display: "block" }}>{name}</span>
                        {/* Like the daily count: the item's type (and brand) under its name. */}
                        <SubLine>
                          {[ITEM_TYPE_LABEL[row.item?.type ?? ""] ?? row.item?.type, row.item?.brand].filter(Boolean).join(" · ")}
                        </SubLine>
                      </TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap pxl-datatable__td--field-align">
                        <Qty value={systemQty} unit={row.unit} auto={false} />
                      </TableCell>
                      <TableCell>
                        <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                          {/* A number field: narrow, not a full text column. */}
                          <div style={{ width: 112, flexShrink: 0 }}>
                            <QuantityCalculatorInput
                              aria-label={`Counted qty for ${name}`}
                              value={row.unopened_qty_text}
                              onValueChange={(value) => updateSplit(row.item_id, { unopened_qty_text: value })}
                              disabled={!canInput}
                              isInvalid={missing}
                            />
                          </div>
                          <UnitField
                            units={units}
                            value={row.unopened_unit}
                            canPick={canInput}
                            label={`Counted unit for ${name}`}
                            onChange={(unit) => updateSplit(row.item_id, { unopened_unit: unit })}
                          />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                          {/* A number field: narrow, not a full text column. */}
                          <div style={{ width: 112, flexShrink: 0 }}>
                            <QuantityCalculatorInput
                              aria-label={`In-use qty for ${name}`}
                              value={row.in_use_qty_text}
                              onValueChange={(value) => updateSplit(row.item_id, { in_use_qty_text: value })}
                              disabled={!canInput}
                              isInvalid={missing}
                            />
                          </div>
                          <UnitField
                            units={units}
                            value={row.in_use_unit}
                            canPick={canInput}
                            label={`In-use unit for ${name}`}
                            onChange={(unit) => updateSplit(row.item_id, { in_use_unit: unit })}
                          />
                        </div>
                      </TableCell>
                      <TableCell align="right" className="pxl-datatable__td--nowrap pxl-datatable__td--field-align">
                        {variance == null ? (
                          <Muted>—</Muted>
                        ) : (
                          <SignedText value={variance}>{formatNum(variance)}</SignedText>
                        )}
                      </TableCell>
                      <TableCell>
                        <div style={{ minWidth: "var(--mp-sizes-56)" }}>
                          <Textarea
                            aria-label={`Note for ${name}`}
                            value={row.note_text}
                            onChange={(e) => updateRow(row.item_id, { note_text: e.target.value })}
                            disabled={!canInput}
                            maxLength={300}
                            rows={1}
                            // One line; grows as lines are added (owner).
                            className="pxl-textarea--grow"
                            isFullWidth
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>,
          )
        )}
      </ItemsCommentsSection>

      {(!readOnly || canStart) && (
        // Pinned to the bottom of the screen (like the daily count).
        <StickyActionBar>
          {showMissing && missingCount && (
            <ErrorCaption>You must enter the counted qty for every item before finishing</ErrorCaption>
          )}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch", gap: "var(--mp-spacing-3)" }}>
            <div>
              {!readOnly && (
                <Button type="button" variant="ghost" onClick={() => window.print()}>
                  Print stock cards
                </Button>
              )}
            </div>
          <ButtonGroup>
            {canInput && (
              <Button type="button" variant="secondary" onClick={handleSave} isLoading={pending}>
                Save draft
              </Button>
            )}
            {canStart && (
              <Button type="button" onClick={handleStart} isLoading={pending}>
                Start counting
              </Button>
            )}
            {canInput && (
              <Button type="button" onClick={handleFinish} isLoading={pending}>
                Finish counting
              </Button>
            )}
          </ButtonGroup>
          </div>
        </StickyActionBar>
      )}

      {hasActions && (
        <AddCountItemsModal
          open={addOpen}
          onOpenChange={setAddOpen}
          existingItemIds={rows.map((row) => row.item_id)}
          load={getStockCountOptions}
          add={(itemIds) => addStockCountItems({ id: count.id, items: itemIds.map((item_id) => ({ item_id })) })}
          onAdded={handleItemsAdded}
        />
      )}

      {!readOnly && (
        <PrintStockCards
          startedLabel={count.started_at ? `Started ${formatDateTime(count.started_at)}` : "Not started"}
          cards={rows.map((row) => ({
            id: row.id,
            name: row.item?.name ?? "Deleted item",
            brand: row.item?.brand ?? null,
            unit: row.unit,
            systemQty: `${formatNum(systemQtyForSelectedUnit(row))} ${row.unit}`,
          }))}
        />
      )}
    </>
  );
}
