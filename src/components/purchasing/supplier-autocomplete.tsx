"use client";

import { useState } from "react";
import { Autocomplete, toast } from "@/pixel";
import { createSupplier } from "@/app/actions/suppliers";

type Supplier = { id: string; name: string };

/**
 * Supplier picker that can add a new supplier from what the user typed (name
 * only; PICs can be added later on the supplier's page).
 */
export function SupplierAutocomplete({
  suppliers,
  value,
  onChange,
  onCreated,
  id,
  "aria-label": ariaLabel = "Supplier",
  placeholder = "Supplier",
  isClearable = false,
  isInvalid = false,
}: {
  suppliers: Supplier[];
  value: string | null;
  onChange: (id: string | null) => void;
  /** Lets the parent keep the new supplier in its own list too. */
  onCreated?: (supplier: Supplier) => void;
  id?: string;
  "aria-label"?: string;
  placeholder?: string;
  isClearable?: boolean;
  isInvalid?: boolean;
}) {
  const [added, setAdded] = useState<Supplier[]>([]);
  const all = [...suppliers, ...added.filter((a) => !suppliers.some((s) => s.id === a.id))].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  return (
    <Autocomplete
      id={id}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      isSearchable
      isClearable={isClearable}
      isInvalid={isInvalid}
      emptyText="No suppliers found"
      options={all.map((s) => ({ value: s.id, label: s.name }))}
      createLabel={(text) => `Add “${text}” as new supplier`}
      onCreate={async (name) => {
        const res = await createSupplier({ name });
        if (!res.ok) return { error: res.error };
        const created = { id: res.id!, name };
        setAdded((prev) => [...prev, created]);
        onCreated?.(created);
        toast.success(`Supplier “${name}” added`);
        return { value: created.id };
      }}
    />
  );
}
