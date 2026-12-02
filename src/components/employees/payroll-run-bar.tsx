"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Button,
  ButtonGroup,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Select,
  toast,
} from "@/pixel";
import { runPayroll, confirmPayrollRun, sendPayslips } from "@/app/actions/payroll-run";

/** The payroll period picker (?ym=YYYY-MM) for the filter bar. */
export function PayrollMonthSelect({
  ym,
  monthOptions,
}: {
  ym: string;
  monthOptions: { key: string; label: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  function onMonthChange(next: string) {
    const sp = new URLSearchParams(params.toString());
    sp.set("ym", next);
    router.replace(`?${sp.toString()}`, { scroll: false });
  }

  return (
    <Select
      aria-label="Payroll month"
      value={ym}
      onChange={(e) => onMonthChange(e.target.value)}
      options={monthOptions.map((o) => ({ value: o.key, label: o.label }))}
    />
  );
}

type Step = "run" | "confirm" | "send";

const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * The payroll run's title-bar actions, one step at a time: Run payroll (no
 * run yet) → Re-run preview + Confirm payroll (preview) → Send payslips
 * (confirmed, not sent yet). One primary at a time.
 */
export function PayrollRunActions({
  anchorYear,
  anchorMonth,
  runId,
  status,
  sentAt,
  canCreate,
  canEdit,
}: {
  anchorYear: number;
  anchorMonth: number;
  runId: string | null;
  status: "draft" | "finalized" | null;
  sentAt: string | null;
  /** Run / re-run payroll. */
  canCreate: boolean;
  /** Confirm payroll and send payslips. */
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<Step | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const periodLabel = `${MONTH[anchorMonth]} ${anchorYear}`;

  function run(step: Step, fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) {
    setBusy(step);
    start(async () => {
      const res = await fn();
      setBusy(null);
      after?.();
      if (!res.ok) {
        // A failed run / confirm / send has no field to show it next to.
        toast.error(res.error ?? "Something went wrong"); // pixel-police-allow-toast-error
        return;
      }
      toast.success(ok);
      router.refresh();
    });
  }

  const loading = (step: Step) => pending && busy === step;

  return (
    <>
      {canCreate && status !== "finalized" && (
        <Button
          variant={status === "draft" ? "secondary" : "primary"}
          isLoading={loading("run")}
          onClick={() => run("run", () => runPayroll(anchorYear, anchorMonth), "Preview generated")}
        >
          {status === "draft" ? "Re-run preview" : "Run payroll"}
        </Button>
      )}

      {canEdit && status === "draft" && runId && (
        <>
          <Button onClick={() => setConfirmOpen(true)}>Confirm payroll</Button>
          {/* Confirming locks the period, so ask first. */}
          <Modal isOpen={confirmOpen} onClose={() => setConfirmOpen(false)} size="sm">
            <ModalContent>
              <ModalHeader>
                Confirm payroll for {periodLabel}?
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                The payroll for {periodLabel} will be locked and can&apos;t be re-run. After that, you can send the
                payslips to crew.
              </ModalBody>
              <ModalFooter>
                <ButtonGroup footer>
                  <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    isLoading={loading("confirm")}
                    onClick={() =>
                      run("confirm", () => confirmPayrollRun(runId), "Payroll confirmed", () => setConfirmOpen(false))
                    }
                  >
                    Confirm payroll
                  </Button>
                </ButtonGroup>
              </ModalFooter>
            </ModalContent>
          </Modal>
        </>
      )}

      {canEdit && status === "finalized" && runId && !sentAt && (
        <Button
          isLoading={loading("send")}
          onClick={() => run("send", () => sendPayslips(runId), "Payslips sent to crew")}
        >
          Send payslips
        </Button>
      )}
    </>
  );
}
