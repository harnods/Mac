"use client";

import { useState } from "react";
import { Button, toast } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { NameModal } from "./name-modal";
import { createUnit } from "@/app/actions/units";

/** "New unit" button + its modal (title bar: primary; empty state: secondary). */
export function AddUnitForm({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New unit
      </Button>
      <NameModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="New unit"
        label="Code"
        maxLength={20}
        onSubmit={async (code) => {
          const res = await createUnit({ code });
          if (res.ok) toast.success("Unit added");
          return res;
        }}
      />
    </>
  );
}
