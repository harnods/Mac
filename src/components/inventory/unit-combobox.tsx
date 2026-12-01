"use client";

import { toast } from "@/pixel";
import { createUnit } from "@/app/actions/units";
import { CreatableCombobox } from "./creatable-combobox";

type Props = {
  units: string[];
  onUnitsChange?: (units: string[]) => void;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  allowCreate?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  id?: string;
};

/** Unit picker; unless `allowCreate` is off, a typed unit can be created on the spot. */
export function UnitCombobox({
  units,
  onUnitsChange,
  value,
  onChange,
  placeholder = "Select unit",
  allowCreate = true,
  isDisabled = false,
  isInvalid = false,
  id,
}: Props) {
  return (
    <CreatableCombobox
      id={id}
      options={units.map((u) => ({ value: u, label: u }))}
      value={value || null}
      onChange={(v) => onChange(v ?? "")}
      placeholder={placeholder}
      isDisabled={isDisabled}
      isInvalid={isInvalid}
      onCreate={
        allowCreate
          ? async (code) => {
              const res = await createUnit({ code });
              if (!res.ok) return { error: res.error };
              onUnitsChange?.([...units, code].sort());
              toast.success(`Unit "${code}" created`);
              return { value: code };
            }
          : undefined
      }
    />
  );
}
