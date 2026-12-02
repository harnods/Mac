"use client";

import { useState } from "react";
import { Autocomplete, Button, FormControl, Icon, Input, Tooltip, toast } from "@/pixel";
import { createPaymentMethod } from "@/app/actions/payment-methods";
import { Trash2 } from "@/pixel/icons";
import { cleanDecimal } from "@/components/shared/decimal";

export type PaymentLine = { key: string; method: string; amount: string };

export function newPaymentLine(method = "", amount = ""): PaymentLine {
  return { key: crypto.randomUUID(), method, amount };
}

/**
 * The payment split of a sales entry: a method (Pixel Autocomplete) and an
 * amount per line, an "Add payment method" button, and the inline error when
 * the split doesn't add up to net sales. Shared by the new and edit forms.
 */
export function SalesPaymentsField({
  payments,
  onChange,
  methods,
  error,
}: {
  payments: PaymentLine[];
  onChange: (next: PaymentLine[]) => void;
  methods: string[];
  error?: string | null;
}) {
  // Methods added here on the fly, until the page reloads the master list.
  const [added, setAdded] = useState<string[]>([]);
  const allMethods = [...methods, ...added.filter((m) => !methods.includes(m))];
  const update = (key: string, patch: Partial<PaymentLine>) =>
    onChange(payments.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  return (
    <FormControl label="Payment methods" isInvalid={!!error} errorMessage={error}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
        {payments.map((p, i) => (
          <div key={p.key} style={{ display: "flex", alignItems: "center", gap: "var(--mp-spacing-2)" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Autocomplete
                aria-label={`Payment method ${i + 1}`}
                placeholder="Payment method"
                value={p.method || null}
                onChange={(v) => update(p.key, { method: v ?? "" })}
                isSearchable
                emptyText="No payment methods found"
                options={allMethods.map((m) => ({ value: m, label: m }))}
                createLabel={(text) => `Add “${text}” as new payment method`}
                onCreate={async (name) => {
                  const res = await createPaymentMethod({ name });
                  if (!res.ok) return { error: res.error };
                  setAdded((prev) => [...prev, name]);
                  toast.success(`Payment method “${name}” added`);
                  return { value: name };
                }}
              />
            </div>
            <Input
              aria-label={`Amount ${i + 1}`}
              inputMode="decimal"
              thousands
              value={p.amount}
              onChange={(e) => update(p.key, { amount: cleanDecimal(e.target.value) })}
              isInvalid={!!error}
              style={{ width: "var(--mp-spacing-40)", textAlign: "right" }}
            />
            {payments.length > 1 ? (
              <Tooltip content="Remove payment method">
                <Button
                  type="button"
                  variant="ghost"
                  iconOnly
                  aria-label={`Remove payment method ${i + 1}`}
                  onClick={() => onChange(payments.filter((x) => x.key !== p.key))}
                >
                  <Icon size="sm">
                    <Trash2 />
                  </Icon>
                </Button>
              </Tooltip>
            ) : (
              <span aria-hidden="true" style={{ width: "var(--mp-sizes-9)", flexShrink: 0 }} />
            )}
          </div>
        ))}
        <div>
          <Button type="button" variant="secondary" onClick={() => onChange([...payments, newPaymentLine()])}>
            Add payment method
          </Button>
        </div>
      </div>
    </FormControl>
  );
}
