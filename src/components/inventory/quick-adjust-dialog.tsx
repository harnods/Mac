"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import {
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Radio,
  Select,
  Text,
  Textarea,
} from "@/components/pixel";
import { cleanDecimal } from "@/components/ui/decimal-input";
import { formatNum, parseDecimal, unitOptionsForItem, convertToItemUnit } from "@/lib/units";
import { createStockAdjustment } from "@/app/actions/stock";
import type { UnitCode } from "@/lib/supabase/types";

const IN_REASONS = ["Initial stock", "Restock", "Correction", "Other"];
const OUT_REASONS = ["Wastage / spoilage", "Expired", "Sample / testing", "Correction", "Other"];
const NOTE_MAX = 280;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemId: string;
  itemName: string;
  itemUnit: string;
  unitConversions?: { from_unit: string; factor: number; to_unit: string }[];
  purchaseUnit?: string | null;
  purchaseUnitQty?: number | null;
  onHand: number;
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Quick stock in / out for one item, from the list's on-hand cell. */
export function QuickAdjustDialog({
  open,
  onOpenChange,
  itemId,
  itemName,
  itemUnit,
  unitConversions = [],
  purchaseUnit = null,
  purchaseUnitQty = null,
  onHand,
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const [direction, setDirection] = useState<"in" | "out">("in");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState(itemUnit);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ qty?: string; reason?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const units = unitOptionsForItem({
    unit: itemUnit as UnitCode,
    purchase_unit: purchaseUnit,
    item_unit_conversions: unitConversions,
  });
  const reasons = direction === "in" ? IN_REASONS : OUT_REASONS;

  const qtyNum = parseDecimal(qty);
  const deltaInBaseUnit =
    !isNaN(qtyNum) && qtyNum > 0
      ? convertToItemUnit(qtyNum, unit as UnitCode, {
          unit: itemUnit as UnitCode,
          purchase_unit: purchaseUnit as UnitCode | null,
          purchase_unit_qty: purchaseUnitQty,
          item_unit_conversions: unitConversions,
        })
      : 0;
  const newOnHand = direction === "in" ? onHand + deltaInBaseUnit : onHand - deltaInBaseUnit;

  function close() {
    setDirection("in");
    setQty("");
    setUnit(itemUnit);
    setReason("");
    setNote("");
    setErrors({});
    setServerError(null);
    onOpenChange(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!qty || !(parseDecimal(qty) > 0)) next.qty = "Enter a quantity above 0.";
    if (!reason) next.reason = "Choose a reason.";
    setErrors(next);
    if (next.qty || next.reason) return;

    start(async () => {
      const res = await createStockAdjustment({
        direction,
        reason: note.trim() ? `${reason} — ${note.trim()}` : reason,
        adjustment_date: today(),
        items: [{ item_id: itemId, qty: parseDecimal(qty), unit }],
      });

      if (!res.ok) { setServerError(res.error); return; }
      toast.success(`Stock ${direction === "in" ? "added" : "reduced"}`);
      close();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          Adjust stock
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSubmit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <div>
                <Text weight="semiBold">{itemName}</Text>
                <Text size="body-small">
                  On hand: {formatNum(onHand)} {itemUnit}
                </Text>
              </div>

              <FormControl label="Direction">
                <div style={{ display: "flex", gap: "var(--mp-spacing-6)" }}>
                  {(["in", "out"] as const).map((d) => (
                    <Radio
                      key={d}
                      name="direction"
                      value={d}
                      label={d === "in" ? "Stock in" : "Stock out"}
                      checked={direction === d}
                      onChange={() => {
                        setDirection(d);
                        setReason("");
                      }}
                    />
                  ))}
                </div>
              </FormControl>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--mp-spacing-6)" }}>
                <FormControl label="Quantity" htmlFor="qa-qty" isInvalid={!!errors.qty} errorMessage={errors.qty}>
                  <Input
                    id="qa-qty"
                    inputMode="decimal"
                    autoComplete="off"
                    isFullWidth
                    isInvalid={!!errors.qty}
                    value={qty}
                    onChange={(e) => {
                      setQty(cleanDecimal(e.target.value));
                      setErrors((x) => ({ ...x, qty: undefined }));
                    }}
                    suffix={units.length > 1 ? undefined : unit}
                    autoFocus
                  />
                </FormControl>
                {units.length > 1 && (
                  <FormControl label="Unit" htmlFor="qa-unit">
                    <Select
                      id="qa-unit"
                      isFullWidth
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      options={units.map((u) => ({ value: u, label: u }))}
                    />
                  </FormControl>
                )}
              </div>

              {qtyNum > 0 && (
                <Text size="body-small">
                  New on hand: {formatNum(newOnHand)} {itemUnit}
                </Text>
              )}

              <FormControl label="Reason" htmlFor="qa-reason" isInvalid={!!errors.reason} errorMessage={errors.reason}>
                <Select
                  id="qa-reason"
                  isFullWidth
                  isInvalid={!!errors.reason}
                  placeholder="Reason"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setErrors((x) => ({ ...x, reason: undefined }));
                  }}
                  options={reasons.map((r) => ({ value: r, label: r }))}
                />
              </FormControl>

              <FormControl label="Note (optional)" htmlFor="qa-note" maxLength={NOTE_MAX} valueLength={note.length}>
                <Textarea
                  id="qa-note"
                  isFullWidth
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  maxLength={NOTE_MAX}
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={pending}>
                Save
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
