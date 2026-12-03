"use client";

import { AutocompleteMultiple } from "@/pixel";

export type PickerItem = { id: string; name: string; brand?: string | null; type?: string | null };

/**
 * A line-item picker that adds several items at once: Pixel's Autocomplete
 * in its checkbox mode (search typed in the field, a checkbox per item, the
 * type and brand under its name) with a "Select items" button that confirms.
 * Closing the menu without confirming changes nothing.
 */
export function ItemMultiPicker({
  items,
  value,
  onConfirm,
  typeLabel,
  ariaLabel = "Item",
  isInvalid = false,
}: {
  items: PickerItem[];
  /** The item currently on this row, if any. */
  value: string | null;
  onConfirm: (ids: string[]) => void;
  typeLabel?: (type: string) => string;
  ariaLabel?: string;
  isInvalid?: boolean;
}) {
  return (
    // Select-like fields take at most 3 of the 6 form columns (owner rule).
    <div style={{ width: "var(--mp-sizes-56)" }}>
      <AutocompleteMultiple
        aria-label={ariaLabel}
        value={value}
        onConfirm={onConfirm}
        isInvalid={isInvalid}
        placeholder="Select item"
        emptyText="No items found"
        confirmLabel={(n) => (n > 1 ? `Select ${n} items` : "Select items")}
        options={items.map((item) => ({
          value: item.id,
          label: item.brand ? `${item.name} · ${item.brand}` : item.name,
          description: item.type ? (typeLabel ? typeLabel(item.type) : item.type) : undefined,
        }))}
      />
    </div>
  );
}
