"use client";

import { useState } from "react";
import { Button, toast } from "@/pixel";
import { Plus } from "@/pixel/icons";
import { NameModal } from "./name-modal";
import { createLocation } from "@/app/actions/locations";

/** "New location" button + its modal (title bar: primary; empty state: secondary). */
export function AddLocationForm({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New location
      </Button>
      <NameModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="New location"
        label="Name"
        maxLength={80}
        onSubmit={async (name) => {
          const res = await createLocation({ name });
          if (res.ok) toast.success("Location added");
          return res;
        }}
      />
    </>
  );
}
