"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Banner,
  Button,
  FormActions,
  FormControl,
  FormLayout,
  FormRow,
  FormSection,
  Input,
  Text,
  Textarea,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { parseDecimal } from "@/lib/units";
import { formatRp } from "@/lib/format";
import { updateSalesEntry } from "@/app/actions/sales";
import { TotalsList } from "@/components/purchasing/transaction-summary";
import { SalesPaymentsField, newPaymentLine, type PaymentLine } from "@/components/sales/sales-payments-field";

const SERVICE_CHARGE_RATE = 0.05;
const TAX_RATE = 0.10;
const SHIFT_MAX = 60;
const NOTES_MAX = 500;

const note = { color: "var(--mp-colors-text-secondary)" };

/**
 * Edit a sales entry's details, discount and payment split (products can't
 * change — delete and record again). Ghost Cancel · primary Save changes.
 */
export function SalesEditForm({
  id,
  grossSales,
  paymentMethods,
  initial,
}: {
  id: string;
  grossSales: number;
  paymentMethods: string[];
  initial: { entry_date: string; shift: string; notes: string; total_discount: number; payments: { method: string; amount: number }[] };
}) {
  // Include any already-recorded methods that are no longer in the master list.
  const methodOptions = [...new Set([...paymentMethods, ...initial.payments.map((p) => p.method)])];
  const router = useRouter();
  const [pending, start] = useTransition();
  const [entryDate, setEntryDate] = useState(initial.entry_date);
  const [shift, setShift] = useState(initial.shift);
  const [notes, setNotes] = useState(initial.notes);
  const [discountText, setDiscountText] = useState(initial.total_discount ? String(initial.total_discount) : "");
  const [payments, setPayments] = useState<PaymentLine[]>(
    initial.payments.length
      ? initial.payments.map((p) => newPaymentLine(p.method, String(p.amount)))
      : [newPaymentLine()],
  );
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const discount = Math.min(discountText.trim() ? parseDecimal(discountText) : 0, grossSales);
  const serviceCharge = Math.round(grossSales * SERVICE_CHARGE_RATE);
  const taxTotal = Math.round((grossSales - discount + serviceCharge) * TAX_RATE);
  const netSales = grossSales - discount + serviceCharge + taxTotal;

  const filledPayments = payments.filter((p) => p.method.trim() && p.amount.trim());
  const allocated = filledPayments.reduce((s, p) => s + parseDecimal(p.amount), 0);
  const paymentsBalanced = filledPayments.length === 0 || Math.round(allocated) === Math.round(netSales);
  const paymentsError = submitted && !paymentsBalanced ? "Payment total must equal net sales" : null;

  function handleSubmit() {
    setSubmitted(true);
    setServerError(null);
    if (!paymentsBalanced) return;
    start(async () => {
      const res = await updateSalesEntry(id, {
        entry_date: entryDate,
        shift: shift || undefined,
        total_discount: discountText.trim() ? parseDecimal(discountText) : 0,
        payments: filledPayments.map((p) => ({ method: p.method.trim(), amount: parseDecimal(p.amount) })),
        notes: notes || undefined,
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Changes saved");
      router.push(`/sales/${id}`);
    });
  }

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
          To change the products sold, delete this entry and record a new one.
        </Text>
      </FormSection>

      <FormSection title="Payment">
        <SalesPaymentsField payments={payments} onChange={setPayments} methods={methodOptions} error={paymentsError} />
      </FormSection>

      <FormActions>
        <Button type="button" variant="ghost" onClick={() => router.push(`/sales/${id}`)}>
          Cancel
        </Button>
        <Button type="submit" isLoading={pending}>
          Save changes
        </Button>
      </FormActions>
    </FormLayout>
  );
}
