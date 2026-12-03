"use client";

import { useState } from "react";
import { toast } from "@/pixel";
import { createStationQuick } from "@/app/actions/locations";
import type { Location } from "@/lib/supabase/types";
import { CreatableCombobox } from "./creatable-combobox";

type Option = Pick<Location, "id" | "name">;

/** Storage-location picker that can add a new location from what the user typed. */
export function LocationCombobox({
  locations: initial,
  value,
  onChange,
  id,
}: {
  locations: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  id?: string;
}) {
  const [options, setOptions] = useState<Option[]>(initial);

  return (
    <CreatableCombobox
      id={id}
      options={options.map((l) => ({ value: l.id, label: l.name }))}
      value={value}
      onChange={onChange}
      placeholder="Select station"
      isClearable
      createLabel={(text) => `Add “${text}” as new station`}
      onCreate={async (name) => {
        const res = await createStationQuick({ name });
        if (!res.ok) return { error: res.error };
        const created: Option = { id: res.id, name };
        setOptions((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        toast.success(`Station “${name}” added`);
        return { value: created.id };
      }}
    />
  );
}
