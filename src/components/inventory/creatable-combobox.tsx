"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { ComboboxTrigger, Input, Popover, PopoverDivider, PopoverListItem, Text } from "@/pixel";
import { ChevronDown, X } from "@/pixel/icons";

export interface CreatableOption {
  value: string;
  label: string;
}

/**
 * A type-to-create picker (category, unit, location): the closed field is
 * Pixel's ComboboxTrigger (Autocomplete's own control), the menu a Pixel
 * Popover with a search Input, the options as PopoverListItems and, when the
 * typed text matches nothing, a "Create “…”" item. A failed create shows its
 * message inside the menu, next to what the user typed.
 */
export function CreatableCombobox({
  options,
  value,
  onChange,
  onCreate,
  placeholder = "Select",
  createLabel = (text) => `Create “${text}”`,
  isClearable = false,
  isDisabled = false,
  isInvalid = false,
  id,
  "aria-label": ariaLabel,
}: {
  options: CreatableOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  /** Creates the typed entry and returns its new value, or an error message. */
  onCreate?: (text: string) => Promise<{ value: string } | { error: string }>;
  placeholder?: string;
  createLabel?: (text: string) => string;
  isClearable?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  id?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState<number | undefined>(undefined);
  const [creating, start] = useTransition();
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const selected = options.find((o) => o.value === value) ?? null;
  const trimmed = query.trim();
  const filtered = trimmed
    ? options.filter((o) => o.label.toLowerCase().includes(trimmed.toLowerCase()))
    : options;
  const exactMatch = options.some((o) => o.label.toLowerCase() === trimmed.toLowerCase());
  const canCreate = !!onCreate && !!trimmed && !exactMatch;

  function close() {
    setOpen(false);
    setQuery("");
    setError(null);
  }

  function toggle() {
    if (isDisabled) return;
    if (open) {
      close();
      return;
    }
    setWidth(triggerRef.current?.offsetWidth);
    setOpen(true);
  }

  function pick(next: string) {
    onChange(next);
    close();
  }

  function create() {
    if (!canCreate || !onCreate) return;
    const text = trimmed;
    setError(null);
    start(async () => {
      const res = await onCreate(text);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      onChange(res.value);
      close();
    });
  }

  function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (filtered.length > 0 && (exactMatch || !canCreate)) {
      const exact = filtered.find((o) => o.label.toLowerCase() === trimmed.toLowerCase());
      pick((exact ?? filtered[0]).value);
    } else if (canCreate) {
      create();
    }
  }

  return (
    <div style={{ display: "grid" }}>
      <Popover
        isOpen={open}
        onClose={close}
        minWidth={width}
        trigger={
          <ComboboxTrigger
            ref={triggerRef}
            id={id}
            aria-label={ariaLabel}
            aria-expanded={open}
            aria-haspopup="listbox"
            isInvalid={isInvalid}
            isDisabled={isDisabled}
            onClick={toggle}
          >
            <span className="pxl-autocomplete__value" data-placeholder={!selected}>
              {selected ? selected.label : placeholder}
            </span>
            <span className="pxl-autocomplete__icons">
              {isClearable && selected && !isDisabled && (
                <span
                  role="button"
                  tabIndex={-1}
                  className="pxl-autocomplete__clear"
                  aria-label="Clear"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(null);
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </span>
              )}
              <ChevronDown size={16} aria-hidden="true" className="pxl-autocomplete__icon" />
            </span>
          </ComboboxTrigger>
        }
      >
        <div style={{ padding: "var(--mp-spacing-2)" }}>
          <Input
            variant="search"
            autoFocus
            isFullWidth
            aria-label={onCreate ? "Search or create" : "Search"}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setError(null);
            }}
            onClear={() => setQuery("")}
            onKeyDown={onSearchKey}
          />
        </div>
        <div role="listbox" style={{ maxHeight: "var(--mp-spacing-64)", overflowY: "auto" }}>
          {filtered.map((o) => (
            <PopoverListItem
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              isActive={o.value === value}
              onClick={() => pick(o.value)}
            >
              {o.label}
            </PopoverListItem>
          ))}
          {filtered.length === 0 && !canCreate && (
            <div style={{ padding: "var(--mp-spacing-2) var(--mp-spacing-3)" }}>
              <Text size="body" style={{ color: "var(--mp-colors-text-secondary)" }}>
                {onCreate ? "No results found. Type to create one." : "No results found"}
              </Text>
            </div>
          )}
        </div>
        {canCreate && (
          <>
            {filtered.length > 0 && <PopoverDivider />}
            <PopoverListItem onClick={create} disabled={creating}>
              {creating ? "Creating…" : createLabel(trimmed)}
            </PopoverListItem>
          </>
        )}
        {error && (
          <div style={{ padding: "var(--mp-spacing-2) var(--mp-spacing-3)" }}>
            <Text size="body-small" role="alert" style={{ color: "var(--mp-colors-text-danger)" }}>
              {error}
            </Text>
          </div>
        )}
      </Popover>
    </div>
  );
}
