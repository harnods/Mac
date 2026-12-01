"use client";

import { useState, type ReactNode } from "react";
import { Checkbox, ComboboxTrigger, Input, Popover, Text } from "@/pixel";
import { ChevronDown } from "@/pixel/icons";

export type ChecklistOption = { value: string; label: string; description?: string };

/**
 * A field that opens a searchable checklist (pick several at once): the
 * closed field is Autocomplete's own control (ComboboxTrigger), the menu a
 * Pixel Popover with a search Input and Checkbox rows. Used by the line-item
 * forms where one pick can fill several rows. `footer` adds e.g. a confirm
 * Button under the list.
 */
export function ChecklistPicker({
  label,
  placeholder,
  ariaLabel,
  options,
  checked,
  onToggle,
  isOpen,
  onOpenChange,
  footer,
  emptyText = "No results found",
  searchLabel = "Search",
  isInvalid = false,
}: {
  /** The closed field's text; null shows the placeholder. */
  label: string | null;
  placeholder: string;
  ariaLabel: string;
  options: ChecklistOption[];
  checked: (value: string) => boolean;
  onToggle: (value: string) => void;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  footer?: ReactNode;
  emptyText?: string;
  searchLabel?: string;
  isInvalid?: boolean;
}) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const visible = term
    ? options.filter((o) => `${o.label} ${o.description ?? ""}`.toLowerCase().includes(term))
    : options;

  function setOpen(open: boolean) {
    if (!open) setSearch("");
    onOpenChange(open);
  }

  // A grid parent stretches the Popover's inline-block wrapper, so the field
  // fills its column the way Autocomplete does.
  return (
    <div style={{ display: "grid" }}>
      <Popover
        isOpen={isOpen}
        onClose={() => setOpen(false)}
        placement="bottom-start"
        minWidth={288}
        trigger={
          <ComboboxTrigger
            aria-label={ariaLabel}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            isInvalid={isInvalid}
            onClick={() => setOpen(!isOpen)}
          >
            <span className="pxl-autocomplete__value" data-placeholder={!label}>
              {label ?? placeholder}
            </span>
            <span className="pxl-autocomplete__icons">
              <ChevronDown size={16} aria-hidden="true" className="pxl-autocomplete__icon" />
            </span>
          </ComboboxTrigger>
        }
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--mp-spacing-3)",
            padding: "var(--mp-spacing-2)",
            alignSelf: "stretch",
          }}
        >
          <Input
            variant="search"
            aria-label={searchLabel}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch("")}
            isFullWidth
            autoFocus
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
            {visible.length === 0 ? (
              <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                {emptyText}
              </Text>
            ) : (
              visible.map((o) => (
                <Checkbox
                  key={o.value}
                  label={o.label}
                  description={o.description}
                  checked={checked(o.value)}
                  onChange={() => onToggle(o.value)}
                />
              ))
            )}
          </div>
          {footer}
        </div>
      </Popover>
    </div>
  );
}
