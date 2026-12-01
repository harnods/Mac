"use client";

import { useState } from "react";
import { toast } from "@/pixel";
import { createCategory } from "@/app/actions/inventory";
import type { Category } from "@/lib/supabase/types";
import { CreatableCombobox } from "./creatable-combobox";

type Option = Pick<Category, "id" | "name">;

/** Category picker that can add a new category from what the user typed. */
export function CategoryCombobox({
  categories: initial,
  value,
  onChange,
  catType = "ingredient",
  id,
}: {
  categories: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  catType?: string;
  id?: string;
}) {
  const [options, setOptions] = useState<Option[]>(initial);

  return (
    <CreatableCombobox
      id={id}
      options={options.map((c) => ({ value: c.id, label: c.name }))}
      value={value}
      onChange={onChange}
      placeholder="Select category"
      isClearable
      createLabel={(text) => `Add “${text}” as new category`}
      onCreate={async (name) => {
        const res = await createCategory({ name, type: catType });
        if (!res.ok) return { error: res.error };
        const created: Option = { id: res.id!, name };
        setOptions((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        toast.success(`Category “${name}” added`);
        return { value: created.id };
      }}
    />
  );
}
