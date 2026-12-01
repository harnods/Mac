"use client";

import { useState, useTransition } from "react";
import {
  ComboboxTrigger,
  Input,
  Popover,
  PopoverDivider,
  PopoverListItem,
  Text,
  toast,
} from "@/pixel";
import { ChevronDown } from "@/pixel/icons";
import type { ActionResult } from "@/app/actions/employees";

type Option = { id: string; name: string };

/**
 * A type-to-create picker for HR master data (department, job level, job
 * position). The closed field is the Pixel `ComboboxTrigger` (Autocomplete's
 * own control); the menu is a Pixel `Popover` with a search field, the
 * matching records and an "Add “…” as new …" row when nothing matches exactly.
 */
export function MasterDataCombobox({
  options: initial,
  value,
  onChange,
  placeholder,
  entityLabel,
  onCreate,
  isInvalid = false,
}: {
  options: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  placeholder: string;
  entityLabel: string;
  onCreate: (name: string) => Promise<ActionResult>;
  isInvalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<Option[]>(initial);
  const [pending, start] = useTransition();

  const selected = options.find((c) => c.id === value) ?? null;
  const trimmed = query.trim();
  const exactMatch = options.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  const shown = trimmed
    ? options.filter((c) => c.name.toLowerCase().includes(trimmed.toLowerCase()))
    : options;
  const noun = entityLabel.toLowerCase();

  function close() {
    setOpen(false);
    setQuery("");
  }

  function handleCreate() {
    if (!trimmed || exactMatch || pending) return;
    start(async () => {
      const res = await onCreate(trimmed);
      if (!res.ok) {
        // A failed create has no form field of its own to sit under.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      const created: Option = { id: res.id!, name: trimmed };
      setOptions((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      onChange(created.id);
      close();
      toast.success(`${entityLabel} added`);
    });
  }

  return (
    // A grid cell stretches the Popover's inline-block wrapper to the field width.
    <div style={{ display: "grid" }}>
      <Popover
        isOpen={open}
        onClose={close}
        placement="bottom-start"
        minWidth={280}
        trigger={
          <div className="pxl-autocomplete pxl-autocomplete--full">
            <ComboboxTrigger
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-label={entityLabel}
              isInvalid={isInvalid}
              onClick={() => (open ? close() : setOpen(true))}
            >
              <span className="pxl-autocomplete__value" data-placeholder={!selected}>
                {selected ? selected.name : placeholder}
              </span>
              <span className="pxl-autocomplete__icons">
                <ChevronDown size={16} aria-hidden="true" className="pxl-autocomplete__icon" />
              </span>
            </ComboboxTrigger>
          </div>
        }
      >
        <div style={{ width: "100%", padding: "0 var(--mp-spacing-3) var(--mp-spacing-2)" }}>
          <Input
            variant="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (shown.length === 1 && exactMatch) {
                  onChange(shown[0].id);
                  close();
                } else handleCreate();
              }
            }}
            aria-label={`Search ${noun}`}
            isFullWidth
          />
        </div>
        {trimmed && !exactMatch && (
          <PopoverListItem onClick={handleCreate} disabled={pending}>
            Add “{trimmed}” as new {noun}
          </PopoverListItem>
        )}
        {shown.map((c) => (
          <PopoverListItem
            key={c.id}
            isActive={value === c.id}
            onClick={() => {
              onChange(c.id);
              close();
            }}
          >
            {c.name}
          </PopoverListItem>
        ))}
        {options.length === 0 && !trimmed && (
          <div style={{ width: "100%", padding: "var(--mp-spacing-2) var(--mp-spacing-3)" }}>
            <Text size="label-small">Type to create one.</Text>
          </div>
        )}
        {selected && (
          <>
            <PopoverDivider />
            <PopoverListItem
              onClick={() => {
                onChange(null);
                close();
              }}
            >
              Clear {noun}
            </PopoverListItem>
          </>
        )}
      </Popover>
    </div>
  );
}
