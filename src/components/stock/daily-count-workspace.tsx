"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  ButtonGroup,
  StickyActionBar,
  DetailSection,
  FormControl,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  toast,
} from "@/pixel";
import { formatNum, parseDecimal } from "@/lib/units";
import { expectedClosing, varianceOf, type FormulaAttribute } from "@/lib/daily-count";
import { QuantityCalculatorInput } from "@/components/stock/quantity-calculator-input";
import { AddCountItemsModal } from "@/components/stock/add-count-items-modal";
import {
  ErrorCaption,
  ITEM_TYPE_LABEL,
  Muted,
  SignedText,
  SubLine,
  SummaryField,
  SummaryGrid,
  type CountStatus,
} from "@/components/stock/stock-ui";
import {
  addDailyStockCountItems,
  finishDailyStockCount,
  getDailyCountOptions,
  refreshDailySoldQty,
  saveDailyStockCountDraft,
  startDailyStockCount,
  type AddedDailyCountItem,
} from "@/app/actions/daily-stock";

export type DailyCountItem = {
  id: string;
  item_id: string;
  unit: string;
  opening_qty: number;
  sold_qty: number;
  /** Formula attribute quantities by key. */
  adjustments: Record<string, number> | null;
  counted_qty: number | null;
  variance_note: string | null;
  item: { name: string; brand: string | null; type: string; unit: string } | null;
};

type RowState = DailyCountItem & {
  /** What is typed per formula attribute, by key. */
  adj_text: Record<string, string>;
  counted_text: string;
  note_text: string;
};

function numOrNull(text: string) {
  if (text.trim() === "") return null;
  const value = parseDecimal(text);
  return Number.isFinite(value) ? value : null;
}

function toRowState(item: DailyCountItem): RowState {
  return {
    ...item,
    adj_text: Object.fromEntries(Object.entries(item.adjustments ?? {}).map(([k, v]) => [k, v == null ? "" : String(v)])),
    counted_text: item.counted_qty == null ? "" : String(item.counted_qty),
    note_text: item.variance_note ?? "",
  };
}

function lineOf(row: RowState) {
  return {
    opening_qty: Number(row.opening_qty),
    sold_qty: Number(row.sold_qty),
    adjustments: Object.fromEntries(Object.entries(row.adj_text).map(([k, v]) => [k, numOrNull(v)])),
  };
}

function adjustmentsOf(row: RowState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(row.adj_text)) {
    const n = numOrNull(v);
    if (n != null) out[k] = n;
  }
  return out;
}

function toPayload(id: string, note: string, rows: RowState[]) {
  return {
    id,
    note: note.trim() || undefined,
    items: rows.map((row) => ({
      item_id: row.item_id,
      adjustments: adjustmentsOf(row),
      counted_qty: numOrNull(row.counted_text),
      variance_note: row.note_text.trim() || null,
    })),
  };
}

function needsReason(row: RowState, attributes: FormulaAttribute[]) {
  const variance = varianceOf(lineOf(row), attributes, numOrNull(row.counted_text));
  return variance != null && Number(variance.toFixed(4)) !== 0 && row.note_text.trim() === "";
}

function VarianceValue({ value }: { value: number | null }) {
  if (value == null) return <Muted>—</Muted>;
  const rounded = Number(value.toFixed(4));
  return <SignedText value={rounded}>{formatNum(rounded)}</SignedText>;
}

/** A quantity input cell; a fixed min width keeps the calculator beside the field. */
function QtyCell({
  label,
  value,
  onChange,
  disabled,
  isInvalid = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  isInvalid?: boolean;
}) {
  return (
    // A number field: narrow, not a full text column (viewing: just the number).
    <div style={disabled ? undefined : { width: "var(--mp-sizes-28, 112px)" }}>
      <QuantityCalculatorInput
        aria-label={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        isInvalid={isInvalid}
      />
    </div>
  );
}

/**
 * The working part of a daily stock count's detail page: the live summary,
 * the per-item ledger (opening, received, sold, R&D, waste, counted,
 * variance, reason), and the workflow actions in the footer — Refresh sold,
 * Add items, Start counting, Save draft, Finish counting.
 */
export function DailyCountWorkspace({
  count,
  items,
  attributes,
  canEdit,
  viewOnly = false,
  summary,
}: {
  count: { id: string; status: CountStatus; count_date: string; note: string | null };
  items: DailyCountItem[];
  /** The count's formula attributes (Purchase, R&D, Waste, ...), in order. */
  attributes: FormulaAttribute[];
  canEdit: boolean;
  viewOnly?: boolean;
  /** The record's summary fields, drawn first in the summary grid. */
  summary?: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [refreshing, startRefresh] = useTransition();
  const [note, setNote] = useState(count.note ?? "");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<RowState[]>(() => items.map(toRowState));
  const [addOpen, setAddOpen] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [showInvalid, setShowInvalid] = useState(false);

  const isCompleted = count.status === "completed";
  const readOnly = isCompleted || viewOnly;
  const canInput = canEdit && count.status === "counting" && !readOnly;
  const canStart = canEdit && count.status === "draft";

  const countedRows = rows.filter((row) => row.counted_text.trim() !== "").length;
  const visibleRows = rows.filter((row) => (row.item?.name ?? "").toLowerCase().includes(q.toLowerCase()));

  const totals = useMemo(() => {
    let positive = 0;
    let negative = 0;
    for (const row of rows) {
      const variance = varianceOf(lineOf(row), attributes, numOrNull(row.counted_text));
      if (variance == null) continue;
      const rounded = Number(variance.toFixed(4));
      if (rounded > 0) positive += 1;
      if (rounded < 0) negative += 1;
    }
    return { positive, negative };
  }, [rows, attributes]);

  function updateRow(itemId: string, patch: Partial<RowState>) {
    setRows((prev) => prev.map((row) => (row.item_id === itemId ? { ...row, ...patch } : row)));
  }

  function handleStart() {
    startTransition(async () => {
      const res = await startDailyStockCount(count.id);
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
      const res = await saveDailyStockCountDraft(toPayload(count.id, note, rows));
      if (!res.ok) {
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Draft saved");
      router.refresh();
    });
  }

  function handleRefreshSold() {
    startRefresh(async () => {
      const res = await refreshDailySoldQty(count.id);
      if (!res.ok) {
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      setRows((prev) =>
        prev.map((row) => ({
          ...row,
          sold_qty: res.sold[row.item_id] ?? row.sold_qty,
          opening_qty: res.opening[row.item_id] ?? row.opening_qty,
        })),
      );
      toast.success("Sold and opening refreshed from sales");
    });
  }

  function handleFinish() {
    if (rows.some((row) => row.counted_text.trim() === "")) {
      setShowInvalid(true);
      setFinishError("You must enter the counted qty for every item before finishing");
      return;
    }

    const missingReason = rows.find((row) => needsReason(row, attributes));
    if (missingReason) {
      setShowInvalid(true);
      setFinishError(`You must enter a reason for ${missingReason.item?.name ?? "the item with a variance"}`);
      return;
    }
    setShowInvalid(false);
    setFinishError(null);

    startTransition(async () => {
      const res = await finishDailyStockCount(toPayload(count.id, note, rows));
      if (!res.ok) {
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Daily count finished — on hand updated");
      router.refresh();
    });
  }

  function handleItemsAdded(added: AddedDailyCountItem[]) {
    setRows((prev) => [...prev, ...added.map(toRowState)]);
    router.refresh();
  }

  const hasActions = canEdit && !readOnly;

  return (
    <>
      <SummaryGrid>
        {summary}
        <SummaryField label="Progress">{`${countedRows}/${rows.length} items`}</SummaryField>
        <SummaryField label="Positive variance">{`${totals.positive} items`}</SummaryField>
        <SummaryField label="Negative variance">{`${totals.negative} items`}</SummaryField>
      </SummaryGrid>


      {(canInput || note.trim() !== "") && !readOnly && (
        <div style={{ maxWidth: "var(--form-max-width)" }}>
          <FormControl label="Global note" htmlFor="daily-global-note" maxLength={500} valueLength={note.length}>
            <Textarea
              id="daily-global-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={!canInput}
              maxLength={500}
              rows={2}
              isFullWidth
            />
          </FormControl>
        </div>
      )}

      <DetailSection
        title="Items"
        actions={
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
        }
      >
        {visibleRows.length === 0 ? (
          <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
            No matching items.
          </Text>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Item</TableHeaderCell>
                <TableHeaderCell align="right">Opening</TableHeaderCell>
                <TableHeaderCell align="right">Sold</TableHeaderCell>
                {/* The formula's attributes, in its order (Settings > Daily stock count). */}
                {attributes.map((a) => (
                  <TableHeaderCell key={a.key} align={canInput ? "left" : "right"}>
                    {a.label}
                  </TableHeaderCell>
                ))}
                <TableHeaderCell align="right">Expected closing</TableHeaderCell>
                <TableHeaderCell align={canInput ? "left" : "right"}>Counted qty</TableHeaderCell>
                <TableHeaderCell align="right">Variance</TableHeaderCell>
                <TableHeaderCell>Reason</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visibleRows.map((row) => {
                const line = lineOf(row);
                const expected = expectedClosing(line, attributes);
                const counted = numOrNull(row.counted_text);
                const variance = varianceOf(line, attributes, counted);
                const name = row.item?.name ?? "Deleted item";
                const reasonMissing = needsReason(row, attributes) && canInput;

                return (
                  <TableRow key={row.id}>
                    <TableCell className={`pxl-datatable__td--nowrap${canInput ? " pxl-datatable__td--field-align" : ""}`}>
                      <span style={{ display: "block" }}>{name}</span>
                      <SubLine>
                        {ITEM_TYPE_LABEL[row.item?.type ?? ""] ?? row.item?.type} · {row.unit}
                      </SubLine>
                    </TableCell>

                    <TableCell align="right" className={`pxl-datatable__td--nowrap${canInput ? " pxl-datatable__td--field-align" : ""}`}>
                      {formatNum(Number(row.opening_qty))}
                    </TableCell>

                    <TableCell align="right" className={`pxl-datatable__td--nowrap${canInput ? " pxl-datatable__td--field-align" : ""}`}>
                      <Muted>{formatNum(Number(row.sold_qty))}</Muted>
                    </TableCell>

                    {attributes.map((a) => (
                      <TableCell key={a.key}>
                        <QtyCell
                          label={`${a.label} for ${name}`}
                          value={row.adj_text[a.key] ?? ""}
                          onChange={(value) => updateRow(row.item_id, { adj_text: { ...row.adj_text, [a.key]: value } })}
                          disabled={!canInput}
                        />
                      </TableCell>
                    ))}

                    <TableCell align="right" className={`pxl-datatable__td--nowrap${canInput ? " pxl-datatable__td--field-align" : ""}`}>
                      {formatNum(Number(expected.toFixed(4)))}
                    </TableCell>

                    <TableCell>
                      <QtyCell
                        label={`Counted qty for ${name}`}
                        value={row.counted_text}
                        onChange={(value) => updateRow(row.item_id, { counted_text: value })}
                        disabled={!canInput}
                        isInvalid={showInvalid && counted == null}
                      />
                    </TableCell>

                    <TableCell align="right" className={`pxl-datatable__td--nowrap${canInput ? " pxl-datatable__td--field-align" : ""}`}>
                      <VarianceValue value={variance} />
                    </TableCell>

                    <TableCell>
                      <div style={{ minWidth: "var(--mp-sizes-56)" }}>
                        {/* One line: a short reason keeps the rows compact. Viewing: the text. */}
                        {!canInput ? (
                          <span>{row.note_text || "—"}</span>
                        ) : (
                        <Input
                          aria-label={`Reason for ${name}`}
                          value={row.note_text}
                          onChange={(e) => updateRow(row.item_id, { note_text: e.target.value })}
                          disabled={!canInput}
                          maxLength={300}
                          isInvalid={reasonMissing}
                          isFullWidth
                        />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </DetailSection>

      {(hasActions || canStart) && (
        // Pinned to the bottom: used every day on a long item list (owner).
        <StickyActionBar>
          {finishError && <ErrorCaption>{finishError}</ErrorCaption>}
          {/* Refresh sold (ghost) on the far left; the save/flow buttons on the right. */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch", gap: "var(--mp-spacing-3)" }}>
            <div>
              {canInput && (
                <Button type="button" variant="ghost" onClick={handleRefreshSold} isLoading={refreshing}>
                  Refresh sold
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
          load={getDailyCountOptions}
          add={(itemIds) =>
            addDailyStockCountItems({ id: count.id, items: itemIds.map((item_id) => ({ item_id })) })
          }
          onAdded={handleItemsAdded}
        />
      )}
    </>
  );
}
