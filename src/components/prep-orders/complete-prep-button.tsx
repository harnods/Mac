"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  Text,
  Textarea,
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { parseDecimal } from "@/lib/units";
import { Qty } from "@/components/shared/qty";
import { completePrepOrder } from "@/app/actions/prep-orders";

type Props = {
  id: string;
  targetQty: number;
  unit: string;
};

const REASON_MAX = 300;

/** "Complete": records the actual yield (and a reason when it misses the target). */
export function CompletePrepButton({ id, targetQty, unit }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [actualQty, setActualQty] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ actual?: string; reason?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const actual = parseDecimal(actualQty);
  const validActual = !isNaN(actual) && actual > 0;
  const variance = validActual ? actual - targetQty : null;
  const hasVariance = variance !== null && variance !== 0;

  function handleOpen() {
    setActualQty("");
    setReason("");
    setErrors({});
    setServerError(null);
    setOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!validActual) next.actual = "You must fill in actual yield above 0";
    else if (hasVariance && reason.trim().length === 0) next.reason = "You must fill in reason";
    setErrors(next);
    if (next.actual || next.reason) return;

    setServerError(null);
    start(async () => {
      const res = await completePrepOrder(id, actual, hasVariance ? reason.trim() : undefined);
      if (!res.ok) {
        setServerError(res.error);
      } else {
        toast.success("Prep order completed");
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <Button onClick={handleOpen}>Complete</Button>

      <Modal isOpen={open} onClose={() => setOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Complete prep order
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={handleSubmit} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {serverError && <Banner variant="danger">{serverError}</Banner>}
                <Text as="p" size="body">
                  Target: <Qty value={targetQty} unit={unit} />
                </Text>

                <FormControl
                  label="Actual yield"
                  htmlFor="actual-qty"
                  isRequired
                  isInvalid={!!errors.actual}
                  errorMessage={errors.actual}
                >
                  <Input
                    id="actual-qty"
                    inputMode="decimal"
                    autoComplete="off"
                    value={actualQty}
                    onChange={(e) => {
                      setActualQty(cleanDecimal(e.target.value));
                      setErrors((x) => ({ ...x, actual: undefined }));
                    }}
                    suffix={unit}
                    isInvalid={!!errors.actual}
                    autoFocus
                    isFullWidth
                  />
                </FormControl>

                {variance !== null && (
                  <Banner variant={variance === 0 ? "success" : variance < 0 ? "danger" : "warning"}>
                    {variance === 0 ? (
                      "On target"
                    ) : variance < 0 ? (
                      <>
                        Waste: <Qty value={Math.abs(variance)} unit={unit} /> below target
                      </>
                    ) : (
                      <>
                        Non-standard: <Qty value={variance} unit={unit} /> above target
                      </>
                    )}
                  </Banner>
                )}

                {hasVariance && (
                  <FormControl
                    label="Reason"
                    htmlFor="reason"
                    isRequired
                    maxLength={REASON_MAX}
                    valueLength={reason.length}
                    isInvalid={!!errors.reason}
                    errorMessage={errors.reason}
                  >
                    <Textarea
                      id="reason"
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value);
                        setErrors((x) => ({ ...x, reason: undefined }));
                      }}
                      rows={2}
                      maxLength={REASON_MAX}
                      isInvalid={!!errors.reason}
                      isFullWidth
                    />
                  </FormControl>
                )}
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={pending}>
                  Complete
                </Button>
              </ButtonGroup>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </>
  );
}
