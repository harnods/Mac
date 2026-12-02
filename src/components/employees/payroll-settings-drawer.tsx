"use client";

import { useState, useTransition, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerFooter,
  DrawerHeader,
  FormControl,
  Input,
  Select,
  Toggle,
  toast,
} from "@/pixel";
import { updatePayrollSettings } from "@/app/actions/payroll";
import { ordinal } from "@/lib/payroll-settings";

export type SettingsPrefill = {
  effective_date: string;
  cutoff_start_day: number;
  cutoff_end_day: number;
  payday: number;
  daily_allowance_by_attendance: boolean;
  deduct_absence_from_salary: boolean;
};

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) }));

export function PayrollSettingsDrawer({
  open,
  onOpenChange,
  prefill,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefill: SettingsPrefill;
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const [effectiveDate, setEffectiveDate] = useState(today);
  const [cutoffStart, setCutoffStart] = useState("21");
  const [cutoffEnd, setCutoffEnd] = useState("20");
  const [payday, setPayday] = useState("27");
  const [deductAbsence, setDeductAbsence] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  // Reset the form each time the drawer opens, from the current values.
  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- re-seed the form on open */
    setEffectiveDate(prefill.effective_date.slice(0, 10));
    setCutoffStart(String(prefill.cutoff_start_day));
    setCutoffEnd(String(prefill.cutoff_end_day));
    setPayday(String(prefill.payday));
    setDeductAbsence(prefill.deduct_absence_from_salary);
    setDateError(null);
    setServerError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, prefill, today]);

  const close = () => onOpenChange(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveDate) {
      setDateError("You must fill in effective date");
      return;
    }
    setDateError(null);
    setServerError(null);
    start(async () => {
      const res = await updatePayrollSettings({
        effective_date: effectiveDate,
        cutoff_start_day: Number(cutoffStart),
        cutoff_end_day: Number(cutoffEnd),
        payday: Number(payday),
        deduct_absence_from_salary: deductAbsence,
      });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("Payroll settings saved");
      close();
      router.refresh();
    });
  }

  return (
    <Drawer isOpen={open} onClose={close} isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <DrawerHeader>
        Edit payroll settings
        <DrawerCloseButton onClose={close} />
      </DrawerHeader>
      <form onSubmit={handleSubmit} noValidate style={{ display: "contents" }}>
        <DrawerBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <FormControl
              label="Effective date"
              htmlFor="ps-effective"
              isRequired
              isInvalid={!!dateError}
              errorMessage={dateError}
              helpText="Keeping the same date updates the current settings. A new effective date adds a new entry to the history."
            >
              <Input
                id="ps-effective"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                isInvalid={!!dateError}
                isFullWidth
              />
            </FormControl>
            <FormControl label="Cutoff start day" htmlFor="ps-cutoff-start">
              <Select
                id="ps-cutoff-start"
                value={cutoffStart}
                onChange={(e) => setCutoffStart(e.target.value)}
                options={DAY_OPTIONS}
                isFullWidth
              />
            </FormControl>
            <FormControl
              label="Cutoff end day"
              htmlFor="ps-cutoff-end"
              helpText={`Each period runs from the ${ordinal(Number(cutoffStart))} to the ${ordinal(Number(cutoffEnd))} of the next month.`}
            >
              <Select
                id="ps-cutoff-end"
                value={cutoffEnd}
                onChange={(e) => setCutoffEnd(e.target.value)}
                options={DAY_OPTIONS}
                isFullWidth
              />
            </FormControl>
            <FormControl
              label="Payday"
              htmlFor="ps-payday"
              helpText="If a month has fewer days, payday falls on the last day of that month."
            >
              <Select
                id="ps-payday"
                value={payday}
                onChange={(e) => setPayday(e.target.value)}
                options={DAY_OPTIONS}
                isFullWidth
              />
            </FormControl>
            <Toggle
              id="ps-deduct"
              checked={deductAbsence}
              onChange={(e) => setDeductAbsence(e.target.checked)}
              label="Deduct absence from basic salary"
              description={
                deductAbsence
                  ? "Each absent working day (permit, sick, or no show) is deducted from basic salary. Day offs don't count. Deduction: basic salary ÷ working days in the period × absent days."
                  : "Absent days are not deducted from basic salary."
              }
            />
          </div>
        </DrawerBody>
        <DrawerFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" isLoading={pending}>
              Save changes
            </Button>
          </ButtonGroup>
        </DrawerFooter>
      </form>
    </Drawer>
  );
}
