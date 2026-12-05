"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Autocomplete,
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Icon,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  Textarea,
  Tooltip,
  toast,
} from "@/pixel";
import { CircleMinus } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";
import { compatibleUnits, parseDecimal } from "@/lib/units";
import { formatRp } from "@/lib/format";
import { createSalesEntry } from "@/app/actions/sales";
import { ChecklistPicker } from "@/components/purchasing/checklist-picker";
import { TotalsList } from "@/components/purchasing/transaction-summary";
import { SalesPaymentsField, newPaymentLine, type PaymentLine } from "@/components/sales/sales-payments-field";

const SERVICE_CHARGE_RATE = 0.05;
const TAX_RATE = 0.10;
const SHIFT_MAX = 60;
const NOTES_MAX = 500;
// Same column widths as the recipe ingredients table, so the table fits the form.
const QTY_COL = "calc(var(--mp-sizes-22) + var(--mp-spacing-8))";
const UNIT_COL = "calc(var(--mp-sizes-22) + var(--mp-spacing-10))";

/** A product, or one of its variants (Americano - Iced): see getSellables. */
type Product = { key: string; product_id: string; variant_id: string | null; name: string; unit: string; price: number };
/** `product_id` holds the sellable's key (a product, or product:variant). */
type Row = { key: string; product_id: string | null; qty: string; unit: string | null };

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function newRow(): Row {
  return { key: crypto.randomUUID(), product_id: null, qty: "", unit: null };
}

const note = { color: "var(--mp-colors-text-secondary)" };

/**
 * Record a sales entry (docs/patterns/Form.md): details, the products sold
 * (a Pixel Table of picker / qty / unit rows), the live sales summary with the
 * discount, the payment split, then ghost Cancel · primary Save. Errors show
 * inline; a server error in a Banner.
 */
export function SalesForm({ products, paymentMethods }: { products: Product[]; paymentMethods: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const [entryDate, setEntryDate] = useState(todayIso());
  const [shift, setShift] = useState("");
  const [discountText, setDiscountText] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<Row[]>([newRow()]);
  const [payments, setPayments] = useState<PaymentLine[]>([newPaymentLine()]);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const byKey = new Map(products.map((p) => [p.key, p]));
  const priceOf = (key: string | null) => (key ? byKey.get(key)?.price ?? 0 : 0);
  const grossSales = rows.reduce((sum, r) => (r.product_id && r.qty ? sum + parseDecimal(r.qty) * priceOf(r.product_id) : sum), 0);
  const discount = Math.min(discountText.trim() ? parseDecimal(discountText) : 0, grossSales);
  const serviceCharge = Math.round(grossSales * SERVICE_CHARGE_RATE);
  const taxTotal = Math.round((grossSales - discount + serviceCharge) * TAX_RATE);
  const netSales = grossSales - discount + serviceCharge + taxTotal;

  const filledPayments = payments.filter((p) => p.method.trim() && p.amount.trim());
  const allocated = filledPayments.reduce((s, p) => s + parseDecimal(p.amount), 0);
  const paymentsBalanced = filledPayments.length === 0 || Math.round(allocated) === Math.round(netSales);

  const validRows = rows.filter((r) => r.product_id && r.qty && r.unit);
  const productsError = submitted && validRows.length === 0 ? "You must add at least one product with a qty" : null;
  const paymentsError = submitted && !paymentsBalanced ? "Payment total must equal net sales" : null;

  function removeRow(key: string) {
    setRows((p) => (p.length > 1 ? p.filter((r) => r.key !== key) : p));
  }
  function updateRow(key: string, patch: Partial<Row>) {
    setRows((p) => p.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  // Toggling from a row's picker: an unselected product fills the row when it
  // is still blank, otherwise it becomes a new row. Unselecting drops its row.
  function toggleProductForRow(rowKey: string, id: string) {
    setRows((prev) => {
      const existing = prev.find((r) => r.product_id === id);
      if (existing) {
        const next = prev.filter((r) => r.key !== existing.key);
        return next.length ? next : [newRow()];
      }
      const product = byKey.get(id);
      const target = prev.find((r) => r.key === rowKey);
      if (target && !target.product_id) {
        return prev.map((r) =>
          r.key === rowKey ? { ...r, product_id: id, unit: product?.unit ?? null } : r
        );
      }
      return [...prev, { key: crypto.randomUUID(), product_id: id, qty: "", unit: product?.unit ?? null }];
    });
  }

  function addRow() {
    setRows((prev) => (prev.some((r) => !r.product_id) ? prev : [...prev, newRow()]));
  }

  function handleSubmit() {
    setSubmitted(true);
    setServerError(null);
    // rule/btn-no-disabled-validation: Save stays clickable; errors show inline.
    if (!validRows.length || !paymentsBalanced) return;

    start(async () => {
      const res = await createSalesEntry({
        entry_date: entryDate,
        shift: shift || undefined,
        total_discount: discountText.trim() ? parseDecimal(discountText) : 0,
        payments: filledPayments.map((p) => ({ method: p.method.trim(), amount: parseDecimal(p.amount) })),
        notes: notes || undefined,
        items: validRows.map((r) => {
          const sold = byKey.get(r.product_id!)!;
          return { product_id: sold.product_id, variant_id: sold.variant_id, qty: parseDecimal(r.qty), unit: r.unit! };
        }),
      });

      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Sales entry recorded");
      router.push(`/sales/${res.id}`);
    });
  }

  const totalItems = rows.filter((r) => r.product_id && r.qty).length;
  const selectedProductIds = new Set(rows.map((r) => r.product_id).filter((id): id is string => Boolean(id)));

  return (
    <FormLayout
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit();
      }}
    >
      {serverError && <Banner variant="danger">{serverError}</Banner>}

      <FormSection title="Details">
        <FormRow>
          <FormControl label="Date" htmlFor="entry-date">
            <DatePicker id="entry-date" value={entryDate} onChange={setEntryDate} />
          </FormControl>
          <FormControl label="Shift" htmlFor="shift" maxLength={SHIFT_MAX} valueLength={shift.length}>
            <Input id="shift" value={shift} onChange={(e) => setShift(e.target.value)} maxLength={SHIFT_MAX} isFullWidth />
          </FormControl>
        </FormRow>
        <FormControl label="Notes" htmlFor="notes" maxLength={NOTES_MAX} valueLength={notes.length}>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={NOTES_MAX}
            isFullWidth
          />
        </FormControl>
      </FormSection>

      <FormSection title="Products sold">
        <Table boxed>
          <TableHead>
            <TableRow>
              <TableHeaderCell align="right" className="pxl-datatable__index">#</TableHeaderCell>
              <TableHeaderCell style={{ width: "100%" }}>Product</TableHeaderCell>
              <TableHeaderCell style={{ minWidth: QTY_COL, width: QTY_COL }}>Qty</TableHeaderCell>
              <TableHeaderCell style={{ minWidth: UNIT_COL, width: UNIT_COL }}>Unit</TableHeaderCell>
              <TableHeaderCell aria-label="Remove" style={{ width: "1%" }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, idx) => (
              <SalesRowField
                key={row.key}
                row={row}
                index={idx}
                products={products}
                isSelected={(id) => selectedProductIds.has(id)}
                onProductToggle={(id) => toggleProductForRow(row.key, id)}
                onQtyChange={(qty) => updateRow(row.key, { qty })}
                onUnitChange={(unit) => updateRow(row.key, { unit })}
                onRemove={rows.length > 1 ? () => removeRow(row.key) : undefined}
              />
            ))}
          </TableBody>
        </Table>
        {productsError && (
          <Text size="body-small" role="alert" style={{ color: "var(--mp-colors-text-danger)" }}>
            {productsError}
          </Text>
        )}
        <div>
          <Button type="button" variant="secondary" onClick={addRow}>
            Add product
          </Button>
        </div>
        {totalItems > 0 && (
          <Text size="body-small" style={note}>
            {totalItems} product{totalItems !== 1 ? "s" : ""} — stock will be deducted from ingredients and prep items
            based on each product&apos;s recipe.
          </Text>
        )}
      </FormSection>

      <FormSection title="Sales summary">
        <TotalsList
          subtotalFirst
          rows={[
            { label: "Gross sales", value: formatRp(grossSales) },
            {
              label: "Total discount",
              value: (
                <Input
                  aria-label="Total discount"
                  inputMode="decimal"
                  thousands
                  value={discountText}
                  onChange={(e) => setDiscountText(cleanDecimal(e.target.value))}
                  style={{ width: "var(--mp-spacing-40)", textAlign: "right" }}
                />
              ),
            },
            { label: "Service charge (5%)", value: formatRp(serviceCharge) },
            { label: "Tax (PB1 10%)", value: formatRp(taxTotal) },
          ]}
          total={{ label: "Net sales", value: formatRp(netSales) }}
        />
        <Text size="body-small" style={note}>
          Service charge is 5% of gross (before discount); tax is 10% of gross − discount + service charge.
        </Text>
      </FormSection>

      <FormSection title="Payment">
        <SalesPaymentsField payments={payments} onChange={setPayments} methods={paymentMethods} error={paymentsError} />
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.push("/sales")}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          Save
        </Button>
      </FormActions>
    </FormLayout>
  );
}

function SalesRowField({
  row, index, products, isSelected, onProductToggle, onQtyChange, onUnitChange, onRemove,
}: {
  row: Row;
  index: number;
  products: Product[];
  isSelected: (id: string) => boolean;
  onProductToggle: (id: string) => void;
  onQtyChange: (qty: string) => void;
  onUnitChange: (unit: string) => void;
  onRemove?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedProduct = products.find((p) => p.key === row.product_id) ?? null;
  const units = selectedProduct ? compatibleUnits(selectedProduct.unit) : [];
  const n = index + 1;

  return (
    <TableRow>
      <TableCell align="right" className="pxl-datatable__index">{n}</TableCell>

      <TableCell>
        <div>
          <ChecklistPicker
            ariaLabel={`Product, row ${n}`}
            placeholder="Product"
            label={selectedProduct?.name ?? null}
            searchLabel="Search products"
            emptyText="No products found"
            isOpen={open}
            onOpenChange={setOpen}
            options={products.map((p) => ({ value: p.key, label: p.name }))}
            checked={isSelected}
            onToggle={onProductToggle}
          />
        </div>
      </TableCell>

      <TableCell>
        <Input
          aria-label={`Qty, row ${n}`}
          inputMode="decimal"
          value={row.qty}
          onChange={(e) => onQtyChange(cleanDecimal(e.target.value))}
          isFullWidth
        />
      </TableCell>

      <TableCell>
        <div>
          <Autocomplete
            aria-label={`Unit, row ${n}`}
            placeholder="Unit"
            value={row.unit}
            onChange={(v) => v && onUnitChange(v)}
            isSearchable={false}
            isDisabled={!selectedProduct}
            options={units.map((u) => ({ value: u, label: u }))}
          />
        </div>
      </TableCell>

      <TableCell align="right">
        {onRemove && (
          <Tooltip content="Remove product">
            <Button type="button" variant="ghost" iconOnly aria-label={`Remove row ${n}`} onClick={onRemove}>
              <Icon size="sm">
                <CircleMinus />
              </Icon>
            </Button>
          </Tooltip>
        )}
      </TableCell>
    </TableRow>
  );
}
