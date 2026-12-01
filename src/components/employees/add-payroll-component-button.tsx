"use client";

import { useState } from "react";
import { Button } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { PayrollComponentDrawer } from "@/components/employees/payroll-component-drawer";

/** "New payroll component" for the Payroll components title bar (and its empty state). */
export function AddPayrollComponentButton({
  today,
  variant = "primary",
}: {
  today: string;
  variant?: "primary" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New payroll component
      </Button>
      <PayrollComponentDrawer open={open} onOpenChange={setOpen} today={today} />
    </>
  );
}
