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
  toast,
} from "@/pixel";
import { cleanDecimal } from "@/components/shared/decimal";
import { createAllowance, updateAllowance } from "@/app/actions/employees";
import { FORMULA_BASIS_LABEL } from "@/lib/payroll-component";
import type { FormulaBasis, PayrollComponentType } from "@/lib/supabase/types";

export type ComponentPrefill = {
  id: string;
  name: string;
  type: PayrollComponentType;
  effective_date: string;
  formula_basis?: string | null;
  formula_rate?: number | null;
};

const NO_FORMULA = "__none__";

const FORMULA_OPTIONS = [
  { value: NO_FORMULA, label: "No formula (fixed amount)" },
  ...(Object.keys(FORMULA_BASIS_LABEL) as FormulaBasis[]).map((value) => ({
    value,
    label: FORMULA_BASIS_LABEL[value],
  })),
];

const TYPE_OPTIONS = [
  { value: "earning", label: "Earning" },
  { value: "deduction", label: "Deduction" },
];

type Errors = { name?: string; rate?: string; date?: string };

export function PayrollComponentDrawer({
  open,
  onOpenChange,
  prefill,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefill?: ComponentPrefill;
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const isEdit = !!prefill;

  const [name, setName] = useState("");
  const [type, setType] = useState<PayrollComponentType>("earning");
  const [effectiveDate, setEffectiveDate] = useState(today);
  const [formulaBasis, setFormulaBasis] = useState<string>(NO_FORMULA);
  const [formulaRate, setFormulaRate] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- re-seed the form on open */
    setName(prefill?.name ?? "");
    setType(prefill?.type ?? "earning");
    setEffectiveDate(prefill?.effective_date ?? today);
    setFormulaBasis(prefill?.formula_basis ?? NO_FORMULA);
    setFormulaRate(prefill?.formula_rate != null ? String(prefill.formula_rate) : "");
    setErrors({});
    setServerError(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, prefill, today]);

  const close = () => onOpenChange(false);
  const hasFormula = formulaBasis !== NO_FORMULA;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next.name = "You must fill in name";
    if (!effectiveDate) next.date = "You must fill in effective date";
    if (hasFormula && !(Number(formulaRate) > 0)) next.rate = "You must fill in amount per unit";
    setErrors(next);
    if (Object.keys(next).length) return;
    setServerError(null);
    start(async () => {
      const input = {
        name: name.trim(),
        type,
        effective_date: effectiveDate,
        formula_basis: hasFormula ? formulaBasis : null,
        formula_rate: hasFormula ? Number(formulaRate) : null,
      };
      const res = isEdit ? await updateAllowance(prefill.id, input) : await createAllowance(input);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(isEdit ? "Payroll component updated" : "Payroll component created");
      close();
      router.refresh();
    });
  }

  return (
    <Drawer isOpen={open} onClose={close} isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <DrawerHeader>
        {isEdit ? "Edit payroll component" : "New payroll component"}
        <DrawerCloseButton onClose={close} />
      </DrawerHeader>
      <form onSubmit={handleSubmit} noValidate style={{ display: "contents" }}>
        <DrawerBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <FormControl label="Name" htmlFor="pc-name" isRequired isInvalid={!!errors.name} errorMessage={errors.name}>
              <Input
                id="pc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                isInvalid={!!errors.name}
                isFullWidth
                autoFocus
              />
            </FormControl>
            <FormControl label="Type" htmlFor="pc-type">
              <Select
                id="pc-type"
                value={type}
                onChange={(e) => setType(e.target.value as PayrollComponentType)}
                options={TYPE_OPTIONS}
                isFullWidth
              />
            </FormControl>
            <FormControl
              label="Effective date"
              htmlFor="pc-effective"
              isRequired
              isInvalid={!!errors.date}
              errorMessage={errors.date}
              helpText={
                isEdit
                  ? "A new effective date adds a new entry to this component’s history. Fixed amounts are set per crew."
                  : "Fixed amounts are set per crew."
              }
            >
              <Input
                id="pc-effective"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                isInvalid={!!errors.date}
                isFullWidth
              />
            </FormControl>
            <FormControl
              label="Formula (optional)"
              htmlFor="pc-formula"
              helpText="Compute the amount from attendance instead of a fixed amount, e.g. Rp30.000 × late days."
            >
              <Select
                id="pc-formula"
                value={formulaBasis}
                onChange={(e) => setFormulaBasis(e.target.value)}
                options={FORMULA_OPTIONS}
                isFullWidth
              />
            </FormControl>
            {hasFormula && (
              <FormControl
                label="Amount per unit"
                htmlFor="pc-rate"
                isRequired
                isInvalid={!!errors.rate}
                errorMessage={errors.rate}
              >
                <Input
                  id="pc-rate"
                  inputMode="numeric"
                  prefix="Rp"
                  value={formulaRate}
                  onChange={(e) => setFormulaRate(cleanDecimal(e.target.value, true))}
                  isInvalid={!!errors.rate}
                  isFullWidth
                />
              </FormControl>
            )}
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
