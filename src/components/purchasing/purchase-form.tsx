"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Autocomplete,
  Badge,
  Banner,
  Button,
  ButtonGroup,
  Checkbox,
  ComboboxTrigger,
  EmptyState,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Icon,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  SegmentedControl,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tag,
  Text,
  Tooltip,
  badgeColor,
  toast,
  TableSelectLead,
  useTableSort,
} from "@/pixel";
import { SupplierAutocomplete } from "./supplier-autocomplete";
import { ChevronDown, Trash2 } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { formatNum, parseDecimal, unitOptionsForItem } from "@/lib/units";
import { formatNo, formatDate } from "@/lib/format";
import { createPurchase } from "@/app/actions/purchasing";

type Ingredient = {
  id: string;
  name: string;
  unit: string;
  purchase_unit: string | null;
  item_unit_conversions: { from_unit: string; factor: number; to_unit: string }[];
};

type ApprovedRequest = {
  id: string;
  number: number;
  note: string | null;
  created_at: string;
  reviewed_at: string | null;
  purchaseCount: number;
  items: {
    item_id: string;
    item_name: string | null;
    item_deleted: boolean;
    qty: number;
    unit: string;
    purchased_qty: number;
    purchased_unit: string;
  }[];
};

type PurchaseRow = {
  key: string;
  from_pr_id: string | null;        // which PR this row came from
  item_id: string | null;
  qty_requested: string | null;
  requested_unit: string | null;
  already_purchased: number | null;  // already fulfilled from prior purchases on same PR
  already_purchased_unit: string | null;
  qty_purchased: string;
  unit: string | null;
  cost: string;
  cost_mode: "per_unit" | "total";
  row_note: string;
};

function newRow(): PurchaseRow {
  return {
    key: crypto.randomUUID(),
    from_pr_id: null,
    item_id: null,
    qty_requested: null,
    requested_unit: null,
    already_purchased: null,
    already_purchased_unit: null,
    qty_purchased: "",
    unit: null,
    cost: "",
    cost_mode: "per_unit",
    row_note: "",
  };
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

const MAX_ITEMS = 5;
const secondary = { color: "var(--mp-colors-text-secondary)" };

/**
 * Record a purchase (docs/patterns/Form.md): the purchase details (optional
 * approved requests to fill from, transaction date, supplier), then the
 * purchased lines in a Pixel Table, then ghost Cancel · primary Save.
 * Validation shows inline next to the lines; a server error in a Banner.
 */
export function PurchaseForm({
  ingredients,
  approvedRequests,
  suppliers = [],
}: {
  ingredients: Ingredient[];
  approvedRequests: ApprovedRequest[];
  suppliers?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [prIds, setPrIds] = useState<string[]>([]);
  const [prOpen, setPrOpen] = useState(false);
  const [expandedPrs, setExpandedPrs] = useState<Set<string>>(new Set());
  const [transactionDate, setTransactionDate] = useState(today());
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [rows, setRows] = useState<PurchaseRow[]>([newRow()]);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const validRows = rows.filter((r) => r.item_id && r.qty_purchased && r.unit);
  const noItemsError = submitted && validRows.length === 0;
  const dateError = submitted && !transactionDate;
  const missingCost = (r: PurchaseRow) => submitted && !!(r.item_id && r.qty_purchased && r.unit) && !r.cost;
  const { rows: sortedRequests, sortHead } = useTableSort(approvedRequests, {
    number: { type: "number", value: (pr) => pr.number },
    requestDate: { type: "date", value: (pr) => pr.created_at },
    approvedDate: { type: "date", value: (pr) => pr.reviewed_at },
  });

  function handlePrToggle(requestId: string) {
    const pr = approvedRequests.find((r) => r.id === requestId);
    if (!pr) return;

    if (prIds.includes(requestId)) {
      // Deselect — remove rows from this PR
      setPrIds((prev) => prev.filter((id) => id !== requestId));
      setRows((prev) => {
        const remaining = prev.filter((r) => r.from_pr_id !== requestId);
        return remaining.length > 0 ? remaining : [newRow()];
      });
    } else {
      // Select — append rows from this PR
      setPrIds((prev) => [...prev, requestId]);
      const activeItems = pr.items.filter((it) => !it.item_deleted);
      if (activeItems.length === 0) {
        // A notice about the picked request itself, not a field error.
        toast.error("All items in this request have been deleted"); // pixel-police-allow-toast-error
        return;
      }
      if (activeItems.length < pr.items.length) {
        toast.warning(`${pr.items.length - activeItems.length} deleted item(s) skipped`);
      }
      const newRows = activeItems.map((it) => ({
        ...newRow(),
        from_pr_id: requestId,
        item_id: it.item_id,
        qty_requested: String(it.qty),
        requested_unit: it.unit,
        unit: it.unit,
        already_purchased: it.purchased_qty > 0 ? it.purchased_qty : null,
        already_purchased_unit: it.purchased_qty > 0 ? it.purchased_unit : null,
      }));
      setRows((prev) => {
        const isOnlyEmptyRow = prev.length === 1 && !prev[0].item_id && !prev[0].qty_purchased;
        return isOnlyEmptyRow ? newRows : [...prev, ...newRows];
      });
    }
  }

  function clearAllPrs() {
    setPrIds([]);
    setRows([newRow()]);
  }

  function addRow() { setRows((p) => [...p, newRow()]); }
  function removeRow(key: string) { setRows((p) => p.filter((r) => r.key !== key)); }
  function updateRow(key: string, patch: Partial<PurchaseRow>) {
    setRows((p) => p.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function handleItemSelect(key: string, itemId: string) {
    const item = ingredients.find((i) => i.id === itemId);
    updateRow(key, { item_id: itemId, unit: item?.unit ?? null });
  }

  function submit() {
    setSubmitted(true);
    setServerError(null);
    // rule/btn-no-disabled-validation: Save stays clickable; errors show inline.
    if (!transactionDate || !validRows.length || validRows.some((r) => !r.cost)) return;

    const payload = {
      purchase_request_ids: prIds.length > 0 ? prIds : undefined,
      transaction_date: transactionDate,
      supplier_id: supplierId || null,
      items: validRows.map((r) => {
        const qty = parseDecimal(r.qty_purchased);
        const costVal = r.cost ? parseDecimal(r.cost) : null;
        return {
          item_id: r.item_id!,
          qty_requested: r.qty_requested ? parseDecimal(r.qty_requested) : null,
          requested_unit: r.requested_unit ?? null,
          qty_purchased: qty,
          unit: r.unit!,
          cost_per_unit: costVal != null && r.cost_mode === "per_unit" ? costVal : null,
          cost_total: costVal != null && r.cost_mode === "total" ? costVal : null,
          row_note: r.row_note.trim() || null,
        };
      }),
    };

    start(async () => {
      const res = await createPurchase(payload);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Purchase order saved, stock updated");
      router.push(`/purchasing/purchases/${res.id}`);
      router.refresh();
    });
  }

  return (
    <FormLayout
      isFullWidth
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Purchase order details">
        <div style={{ maxWidth: "var(--form-max-width)" }}>
          <FormRow>
            <FormControl
              label="From purchase request"
              helpText={
                prIds.length > 0 ? (
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                    {prIds.map((id) => {
                      const pr = approvedRequests.find((r) => r.id === id);
                      return (
                        <Tag key={id} onClose={() => handlePrToggle(id)} closeLabel={`Remove ${formatNo(pr?.number)}`}>
                          {formatNo(pr?.number)}
                          {pr ? ` · ${pr.items.length} items` : ""}
                        </Tag>
                      );
                    })}
                    <Button type="button" variant="textLink" onClick={clearAllPrs}>
                      Clear all
                    </Button>
                  </span>
                ) : undefined
              }
            >
              <ComboboxTrigger aria-label="From purchase request" aria-haspopup="dialog" onClick={() => setPrOpen(true)}>
                <span className="pxl-autocomplete__value" data-placeholder={prIds.length === 0}>
                  {prIds.length === 0
                    ? "Purchase request"
                    : `${prIds.length} request${prIds.length > 1 ? "s" : ""} selected`}
                </span>
                <span className="pxl-autocomplete__icons">
                  <ChevronDown size={16} aria-hidden="true" className="pxl-autocomplete__icon" />
                </span>
              </ComboboxTrigger>
            </FormControl>

            <FormControl
              label="Transaction date"
              htmlFor="transaction-date"
              isRequired
              isInvalid={dateError}
              errorMessage="You must fill in transaction date"
            >
              <DatePicker
                id="transaction-date"
                value={transactionDate}
                onChange={setTransactionDate}
                isInvalid={dateError}
              />
            </FormControl>

            <FormControl label="Supplier">
              <SupplierAutocomplete suppliers={suppliers} value={supplierId} onChange={setSupplierId} isClearable />
            </FormControl>
          </FormRow>
        </div>
      </FormSection>

      <FormSection title="Items purchased">
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell align="right">No.</TableHeaderCell>
              <TableHeaderCell>Ingredient</TableHeaderCell>
              <TableHeaderCell align="right">Requested</TableHeaderCell>
              <TableHeaderCell align="right">Prev. purchased</TableHeaderCell>
              <TableHeaderCell>Qty purchased</TableHeaderCell>
              <TableHeaderCell>Unit</TableHeaderCell>
              <TableHeaderCell>Cost</TableHeaderCell>
              <TableHeaderCell aria-label="Remove" />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, idx) => (
              <PurchaseRowField
                key={row.key}
                row={row}
                index={idx}
                ingredients={ingredients}
                costError={missingCost(row)}
                onItemSelect={(id) => handleItemSelect(row.key, id)}
                onQtyPurchasedChange={(v) => updateRow(row.key, { qty_purchased: v })}
                onUnitChange={(u) => updateRow(row.key, { unit: u })}
                onCostChange={(v) => updateRow(row.key, { cost: v })}
                onCostModeChange={(mode) => updateRow(row.key, { cost_mode: mode })}
                onRowNoteChange={(v) => updateRow(row.key, { row_note: v })}
                onRemove={rows.length > 1 ? () => removeRow(row.key) : undefined}
              />
            ))}
          </TableBody>
        </Table>

        {noItemsError && (
          <Text size="body-small" role="alert" style={{ color: "var(--mp-colors-text-danger)" }}>
            You must add at least one item with a purchased qty
          </Text>
        )}

        <div>
          <Button type="button" variant="secondary" onClick={addRow}>
            Add item
          </Button>
        </div>
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          Save
        </Button>
      </FormActions>

      {/* Pick approved requests to fill the lines from */}
      <Modal isOpen={prOpen} onClose={() => setPrOpen(false)} size="2xl">
        <ModalContent>
          <ModalHeader>
            Select purchase request
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            {approvedRequests.length === 0 ? (
              <EmptyState
                inline
                title="No approved requests"
                description="Approved purchase requests will appear here."
              />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>
                      {/* Padded like the rows' checkbox, so Number lines up with the numbers. */}
                      <span style={{ paddingLeft: "calc(var(--mp-sizes-4) + var(--mp-spacing-3))" }}>{sortHead("number", "Number")}</span>
                    </TableHeaderCell>
                    <TableHeaderCell>{sortHead("requestDate", "Request date")}</TableHeaderCell>
                    <TableHeaderCell>{sortHead("approvedDate", "Approved date")}</TableHeaderCell>
                    <TableHeaderCell>Item</TableHeaderCell>
                    <TableHeaderCell align="right">Requested</TableHeaderCell>
                    <TableHeaderCell align="right">Purchased / left</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sortedRequests.map((pr) => {
                    const selected = prIds.includes(pr.id);
                    const expanded = expandedPrs.has(pr.id);
                    const visibleItems = expanded ? pr.items : pr.items.slice(0, MAX_ITEMS);
                    const hasMore = pr.items.length > MAX_ITEMS;
                    const line = { display: "block", whiteSpace: "nowrap" } as const;
                    return (
                      <TableRow key={pr.id} interactive selected={selected} onClick={() => handlePrToggle(pr.id)}>
                        <TableCell className="pxl-datatable__td--nowrap">
                          <TableSelectLead
                            align="top"
                            control={
                              <Checkbox
                                aria-label={`Select ${formatNo(pr.number)}`}
                                checked={selected}
                                onChange={() => handlePrToggle(pr.id)}
                              />
                            }
                          >
                            <Text as="span" style={{ display: "block" }}>{formatNo(pr.number)}</Text>
                            {pr.purchaseCount > 0 && <Badge color={badgeColor("partial")}>Partial</Badge>}
                          </TableSelectLead>
                        </TableCell>
                        <TableCell className="pxl-datatable__td--nowrap">{formatDate(pr.created_at)}</TableCell>
                        <TableCell className="pxl-datatable__td--nowrap">
                          {pr.reviewed_at ? formatDate(pr.reviewed_at) : "—"}
                        </TableCell>
                        <TableCell>
                          {visibleItems.map((it, i) => {
                            const fullyDone = it.purchased_qty >= it.qty;
                            return (
                              <span key={i} style={{ ...line, display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
                                <Text as="span" isStrike={fullyDone} style={fullyDone ? secondary : undefined}>
                                  {it.item_name ?? "—"}
                                </Text>
                                {it.item_deleted && <Badge color={badgeColor("deleted")}>Deleted</Badge>}
                              </span>
                            );
                          })}
                          {hasMore && (
                            <Button
                              type="button"
                              variant="textLink"
                              onClick={(e: MouseEvent) => {
                                e.stopPropagation();
                                setExpandedPrs((prev) => {
                                  const next = new Set(prev);
                                  if (expanded) next.delete(pr.id);
                                  else next.add(pr.id);
                                  return next;
                                });
                              }}
                            >
                              {expanded ? "Show less" : `${pr.items.length - MAX_ITEMS} more`}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          {visibleItems.map((it, i) => (
                            <span key={i} style={line}>
                              {formatNum(it.qty)} {it.unit}
                            </span>
                          ))}
                        </TableCell>
                        <TableCell align="right">
                          {visibleItems.map((it, i) => {
                            const fullyDone = it.purchased_qty >= it.qty;
                            const remaining = Math.max(0, it.qty - it.purchased_qty);
                            return (
                              <span
                                key={i}
                                style={{
                                  ...line,
                                  color: fullyDone || it.purchased_qty === 0
                                    ? "var(--mp-colors-text-secondary)"
                                    : "var(--mp-colors-text-warning)",
                                }}
                              >
                                {it.purchased_qty === 0
                                  ? "—"
                                  : fullyDone
                                    ? `${formatNum(it.purchased_qty)} ${it.purchased_unit} (done)`
                                    : `${formatNum(it.purchased_qty)} ${it.purchased_unit} · ${formatNum(remaining)} ${it.unit} left`}
                              </span>
                            );
                          })}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={() => setPrOpen(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={() => setPrOpen(false)}>
                {prIds.length > 0 ? `Confirm (${prIds.length} selected)` : "Done"}
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </FormLayout>
  );
}

function PurchaseRowField({
  row, index, ingredients, costError,
  onItemSelect, onQtyPurchasedChange, onUnitChange,
  onCostChange, onCostModeChange, onRowNoteChange, onRemove,
}: {
  row: PurchaseRow;
  index: number;
  ingredients: Ingredient[];
  costError: boolean;
  onItemSelect: (id: string) => void;
  onQtyPurchasedChange: (v: string) => void;
  onUnitChange: (u: string) => void;
  onCostChange: (v: string) => void;
  onCostModeChange: (mode: "per_unit" | "total") => void;
  onRowNoteChange: (v: string) => void;
  onRemove?: () => void;
}) {
  const selectedItem = ingredients.find((i) => i.id === row.item_id) ?? null;
  const units = selectedItem ? unitOptionsForItem(selectedItem) : [];
  const n = index + 1;

  const showRowNote =
    row.qty_requested !== null &&
    row.qty_purchased !== "" &&
    (parseDecimal(row.qty_purchased) !== parseDecimal(row.qty_requested) || row.unit !== row.requested_unit);

  return (
    <>
      <TableRow>
        <TableCell align="right">{n}</TableCell>

        <TableCell>
          <div style={{ minWidth: "var(--mp-spacing-64)" }}>
            <Autocomplete
              aria-label={`Ingredient, row ${n}`}
              placeholder="Ingredient"
              value={row.item_id}
              onChange={(v) => v && onItemSelect(v)}
              isSearchable
              emptyText="No ingredients found"
              options={ingredients.map((i) => ({ value: i.id, label: i.name }))}
            />
          </div>
        </TableCell>

        <TableCell align="right" className="pxl-datatable__td--nowrap">
          {row.qty_requested ? `${formatNum(Number(row.qty_requested))} ${row.requested_unit ?? ""}` : "—"}
        </TableCell>

        <TableCell align="right" className="pxl-datatable__td--nowrap">
          {row.already_purchased != null ? (
            <span style={{ color: "var(--mp-colors-text-warning)" }}>
              {formatNum(row.already_purchased)} {row.already_purchased_unit}
            </span>
          ) : (
            "—"
          )}
        </TableCell>

        <TableCell>
          <Input
            aria-label={`Qty purchased, row ${n}`}
            inputMode="decimal"
            value={row.qty_purchased}
            onChange={(e) => onQtyPurchasedChange(cleanDecimal(e.target.value))}
            style={{ width: "var(--mp-spacing-24)" }}
          />
        </TableCell>

        <TableCell>
          <div style={{ width: "var(--mp-spacing-32)" }}>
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
        </TableCell>

        <TableCell>
          <FormControl isInvalid={costError} errorMessage="You must fill in cost">
            <div style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
              <Input
                aria-label={`Cost, row ${n}`}
                inputMode="decimal"
                thousands
                value={row.cost}
                onChange={(e) => onCostChange(cleanDecimal(e.target.value))}
                isInvalid={costError}
                style={{ width: "var(--mp-spacing-32)" }}
              />
              <SegmentedControl
                name={`cost-mode-${index}`} /* index, not the random row key: same on server and client */
                ariaLabel={`Cost type, row ${n}`}
                value={row.cost_mode}
                onChange={(v) => onCostModeChange(v as "per_unit" | "total")}
                options={[
                  { value: "per_unit", label: "Per unit" },
                  { value: "total", label: "Total" },
                ]}
              />
            </div>
          </FormControl>
        </TableCell>

        <TableCell align="right">
          {onRemove && (
            <Tooltip content="Remove item">
              <Button type="button" variant="ghost" iconOnly aria-label={`Remove row ${n}`} onClick={onRemove}>
                <Icon size="sm">
                  <Trash2 />
                </Icon>
              </Button>
            </Tooltip>
          )}
        </TableCell>
      </TableRow>

      {/* Row note — shown when the purchased qty differs from the request */}
      {showRowNote && (
        <TableRow>
          <TableCell />
          <TableCell colSpan={6}>
            <FormControl label="Note (qty differs)" htmlFor={`row-note-${index}`} maxLength={300} valueLength={row.row_note.length}>
              <Input
                id={`row-note-${index}`}
                value={row.row_note}
                onChange={(e) => onRowNoteChange(e.target.value)}
                maxLength={300}
                isFullWidth
              />
            </FormControl>
          </TableCell>
          <TableCell />
        </TableRow>
      )}
    </>
  );
}
