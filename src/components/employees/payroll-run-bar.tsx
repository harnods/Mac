"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Select, toast } from "@/pixel";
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

  function run(step: Step, fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) {
    setBusy(step);
    start(async () => {
      const res = await fn();
      setBusy(null);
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
        <Button
          isLoading={loading("confirm")}
          onClick={() => run("confirm", () => confirmPayrollRun(runId), "Payroll confirmed")}
        >
          Confirm payroll
        </Button>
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
