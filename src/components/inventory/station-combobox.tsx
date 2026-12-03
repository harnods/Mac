"use client";

import { useState } from "react";
import { Autocomplete, toast } from "@/pixel";
import { createStationQuick } from "@/app/actions/locations";
import type { Station } from "@/lib/stations";

/**
 * Station picker for products, recipes and prep items (stores the station's
 * code). A typed name that isn't a station yet can be added on the spot.
 */
export function StationCombobox({
  stations: initial,
  value,
  onChange,
  id,
  placeholder = "Select station",
  isClearable = false,
  isInvalid = false,
  "aria-label": ariaLabel,
}: {
  stations: Station[];
  value: string | null;
  onChange: (code: string | null) => void;
  id?: string;
  placeholder?: string;
  isClearable?: boolean;
  isInvalid?: boolean;
  "aria-label"?: string;
}) {
  const [stations, setStations] = useState<Station[]>(initial);

  return (
    <Autocomplete
      id={id}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      isClearable={isClearable}
      isInvalid={isInvalid}
      emptyText="No stations found"
      options={stations.map((s) => ({ value: s.code, label: s.name }))}
      createLabel={(text) => `Add “${text}” as new station`}
      onCreate={async (name) => {
        const res = await createStationQuick({ name });
        if (!res.ok) return { error: res.error };
        setStations((prev) => [...prev, { id: res.id, name, code: res.code }].sort((a, b) => a.name.localeCompare(b.name)));
        toast.success(`Station “${name}” added`);
        return { value: res.code };
      }}
    />
  );
}
