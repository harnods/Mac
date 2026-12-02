"use client";

import { useState } from "react";
import { Button } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { OvertimeCompDrawer } from "@/components/employees/overtime-comp-drawer";
import type { OvertimeCriteriaOptions } from "@/lib/overtime";

/** "New overtime" for the Overtime title bar (and its empty state). */
export function AddOvertimeCompButton({
  options,
  today,
  variant = "primary",
}: {
  options: OvertimeCriteriaOptions;
  today: string;
  variant?: "primary" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New overtime
      </Button>
      <OvertimeCompDrawer open={open} onOpenChange={setOpen} options={options} today={today} />
    </>
  );
}
