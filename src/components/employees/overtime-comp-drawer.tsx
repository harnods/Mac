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
import { cleanDecimal } from "@/components/shared/decimal";
import { createOvertimeCompensation, updateOvertimeCompensation } from "@/app/actions/overtime";
import { OVERTIME_CRITERIA_DISPLAY, type OvertimeCriteria, type OvertimeCriteriaOptions } from "@/lib/overtime";

export type OvertimePrefill = OvertimeCriteria & {
  id: string;
  name: string;
  amount_per_hour: number;
  cap_hours: boolean;
  max_hours_per_day: number;
  effective_date: string;
};

type Errors = { name?: string; date?: string };

const NO_CRITERIA: OvertimeCriteria = { department_id: null, job_position_id: null, job_level_id: null, employment_status_id: null };

const toNumber = (v: string) => (v === "" ? 0 : Number(v.replace(",", ".")));

export function OvertimeCompDrawer({
  open,
  onOpenChange,
  options,
  prefill,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: OvertimeCriteriaOptions;
  prefill?: OvertimePrefill;
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const isEdit = !!prefill;

  const [name, setName] = useState("");
  const [criteria, setCriteria] = useState<OvertimeCriteria>(NO_CRITERIA);
  const [amount, setAmount] = useState("");
  const [capHours, setCapHours] = useState(true);
  const [maxHours, setMaxHours] = useState("4.5");
  const [effectiveDate, setEffectiveDate] = useState(today);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- re-seed the form on open */
    setName(prefill?.name ?? "");
    setCriteria(
      prefill
        ? {
            department_id: prefill.department_id,
            job_position_id: prefill.job_position_id,
            job_level_id: prefill.job_level_id,
            employment_status_id: prefill.employment_status_id,
          }
        : NO_CRITERIA,
    );
    setAmount(prefill ? String(prefill.amount_per_hour) : "");
    setCapHours(prefill?.cap_hours ?? true);
    setMaxHours(prefill ? String(prefill.max_hours_per_day) : "4.5");
    setEffectiveDate(prefill?.effective_date ?? today);
    setErrors({});
    setServerError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, prefill, today]);

  const close = () => onOpenChange(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = "You must fill in name";
    if (!effectiveDate) next.date = "You must fill in effective date";
    setErrors(next);
    if (Object.keys(next).length) return;
    setServerError(null);
    start(async () => {
      const input = {
        name: name.trim(),
        ...criteria,
        amount_per_hour: toNumber(amount),
        cap_hours: capHours,
        max_hours_per_day: toNumber(maxHours),
        effective_date: effectiveDate,
      };
      const res = isEdit
        ? await updateOvertimeCompensation(prefill.id, input)
        : await createOvertimeCompensation(input);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Overtime compensation updated" : "Overtime compensation created");
      close();
      router.refresh();
    });
  }

  return (
    <Drawer isOpen={open} onClose={close} isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <DrawerHeader>
        {isEdit ? "Edit overtime compensation" : "New overtime compensation"}
        <DrawerCloseButton onClose={close} />
      </DrawerHeader>
      <form onSubmit={handleSubmit} noValidate style={{ display: "contents" }}>
        <DrawerBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <FormControl label="Name" htmlFor="ot-name" isRequired isInvalid={!!errors.name} errorMessage={errors.name}>
              <Input
                id="ot-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                isInvalid={!!errors.name}
                isFullWidth
                autoFocus
              />
            </FormControl>
            {/* Who it applies to. A crew gets the matching setting with the
                most criteria; "All …" leaves that criterion out. */}
            <FormControl
              label="Applies to"
              helpText="Crew matching every criterion get this rate. When several settings match a crew, the one with the most criteria applies."
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-3)" }}>
                {OVERTIME_CRITERIA_DISPLAY.map(({ key, label, any }) => (
                  <Select
                    key={key}
                    id={`ot-${key}`}
                    aria-label={label}
                    value={criteria[key] ?? ""}
                    onChange={(e) => setCriteria((c) => ({ ...c, [key]: e.target.value || null }))}
                    options={[{ value: "", label: any }, ...options[key].map((o) => ({ value: o.id, label: o.name }))]}
                    isFullWidth
                  />
                ))}
              </div>
            </FormControl>
            <FormControl label="Amount per hour" htmlFor="ot-amount">
              <Input
                id="ot-amount"
                inputMode="numeric"
                prefix="Rp"
                suffix="/hour"
                value={amount}
                onChange={(e) => setAmount(cleanDecimal(e.target.value, true))}
                isFullWidth
              />
            </FormControl>
            <Toggle
              id="ot-cap"
              checked={capHours}
              onChange={(e) => setCapHours(e.target.checked)}
              label="Cap overtime hours counted"
              description={capHours ? undefined : "All overtime hours are counted."}
            />
            {capHours && (
              <FormControl
                label="Max overtime"
                htmlFor="ot-max"
                helpText="Overtime beyond this many hours per day is not counted. Default 4.5."
              >
                <Input
                  id="ot-max"
                  inputMode="decimal"
                  suffix="hrs/day"
                  value={maxHours}
                  onChange={(e) => setMaxHours(cleanDecimal(e.target.value))}
                  isFullWidth
                />
              </FormControl>
            )}
            <FormControl
              label="Effective date"
              htmlFor="ot-effective"
              isRequired
              isInvalid={!!errors.date}
              errorMessage={errors.date}
              helpText={isEdit ? "A new effective date adds a new entry to this compensation’s history." : undefined}
            >
              <Input
                id="ot-effective"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                isInvalid={!!errors.date}
                isFullWidth
              />
            </FormControl>
          </div>
        </DrawerBody>
        <DrawerFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" isLoading={pending}>
              {isEdit ? "Save changes" : "Save"}
            </Button>
          </ButtonGroup>
        </DrawerFooter>
      </form>
    </Drawer>
  );
}
