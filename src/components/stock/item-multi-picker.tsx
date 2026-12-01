"use client";

import { useState } from "react";
import { Button, Checkbox, ComboboxTrigger, Input, Popover, Text } from "@/pixel";
import { ChevronDown } from "@/pixel/icons";

export type PickerItem = { id: string; name: string; brand?: string | null; type?: string | null };

/**
 * A line-item picker that adds several items at once: the field is a
 * ComboboxTrigger (Autocomplete's own control), its menu a search field, a
 * checkbox per item and an "Add N items" button that confirms the selection.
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
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string[]>([]);

  const selected = items.find((i) => i.id === value) ?? null;
  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;

  function openMenu() {
    setPending(value ? [value] : []);
    setQuery("");
    setOpen(true);
  }

  function close() {
    setPending([]);
    setOpen(false);
  }

  function toggle(id: string) {
    setPending((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function confirm() {
    if (pending.length > 0) onConfirm(pending);
    close();
  }

  return (
    <Popover
      isOpen={open}
      onClose={close}
      minWidth={288}
      trigger={
        <ComboboxTrigger
          aria-label={ariaLabel}
          aria-expanded={open}
          isInvalid={isInvalid}
          onClick={() => (open ? close() : openMenu())}
          title={selected ? [selected.name, selected.brand].filter(Boolean).join(" · ") : undefined}
          style={{ width: "var(--mp-sizes-56)", justifyContent: "space-between" }}
        >
          <span style={{ minWidth: 0, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {selected ? (
              selected.brand ? `${selected.name} · ${selected.brand}` : selected.name
            ) : (
              <span style={{ color: "var(--mp-colors-text-placeholder)" }}>Select item</span>
            )}
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </ComboboxTrigger>
      }
    >
      <div
        style={{
          alignSelf: "stretch",
          display: "flex",
          flexDirection: "column",
          gap: "var(--mp-spacing-2)",
          padding: "0 var(--mp-spacing-3)",
        }}
      >
        <Input
          variant="search"
          aria-label="Search items"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onClear={() => setQuery("")}
          autoFocus
          isFullWidth
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--mp-spacing-2)",
            maxHeight: "var(--mp-sizes-65)",
            overflowY: "auto",
          }}
        >
          {shown.length === 0 ? (
            <Text as="p" size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
              No items found
            </Text>
          ) : (
            shown.map((item) => (
              <Checkbox
                key={item.id}
                checked={pending.includes(item.id)}
                onChange={() => toggle(item.id)}
                label={item.name}
                description={
                  [item.brand, item.type ? (typeLabel ? typeLabel(item.type) : item.type) : null]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
              />
            ))
          )}
        </div>
        <Button type="button" onClick={confirm}>
          {pending.length > 0 ? `Add ${pending.length} item${pending.length > 1 ? "s" : ""}` : "Select items"}
        </Button>
      </div>
    </Popover>
  );
}
