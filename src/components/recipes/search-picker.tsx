"use client";

import { Fragment, type ReactNode } from "react";
import { ComboboxTrigger, Popover, PopoverDivider, PopoverListItem, Text } from "@/pixel";
import { ChevronDown } from "@/pixel/icons";

/** `group`: options are listed under their group's title (PRODUCT, PREP ITEM), in first-seen order. */
export type PickerOption = { value: string; label: string; meta?: string; group?: string };

const fill = { alignSelf: "stretch" } as const;
const secondary = { color: "var(--mp-colors-text-secondary)" } as const;

/**
 * A type-to-create picker built from Pixel pieces: the closed field is
 * `ComboboxTrigger` (Autocomplete's own control, searched in place), the open
 * menu is a Pixel `Popover` with the matching options as `PopoverListItem`s
 * (`isActive` marks the chosen ones) and, when nothing matches exactly, a
 * "Create "…"" item. `footer` sits under the list (e.g. a multi-select confirm).
 */
export function SearchPicker({
  id,
  isOpen,
  onOpenChange,
  valueLabel,
  placeholder,
  ariaLabel,
  searchLabel = "Search",
  query,
  onQueryChange,
  options,
  isSelected,
  onPick,
  onCreate,
  createLabel,
  emptyText = "No items found",
  leading,
  footer,
  isInvalid = false,
  isDisabled = false,
  minWidth = 280,
  trigger,
}: {
  id?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the closed field shows; `placeholder` when empty. */
  valueLabel?: string | null;
  placeholder: string;
  ariaLabel?: string;
  searchLabel?: string;
  query: string;
  onQueryChange: (q: string) => void;
  options: PickerOption[];
  isSelected?: (value: string) => boolean;
  onPick: (value: string) => void;
  /** Offered when the query matches no option exactly. */
  onCreate?: (name: string) => void;
  createLabel?: (name: string) => string;
  emptyText?: string;
  /** Items above the options (e.g. "None"), separated by a divider. */
  leading?: ReactNode;
  footer?: ReactNode;
  isInvalid?: boolean;
  isDisabled?: boolean;
  minWidth?: number;
  /** Replaces the field trigger (e.g. an "Add substitute" text button); it must toggle `isOpen` itself. */
  trigger?: ReactNode;
}) {
  const q = query.trim().toLowerCase();
  const matching = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  // Grouped options stay together under their title, groups in first-seen order.
  const groupOrder = [...new Set(options.map((o) => o.group ?? ""))];
  const visible = [...matching].sort((a, b) => groupOrder.indexOf(a.group ?? "") - groupOrder.indexOf(b.group ?? ""));
  const exact = options.some((o) => o.label.toLowerCase() === q);
  const canCreate = !!onCreate && !!q && !exact;

  return (
    <Popover
      isOpen={isOpen}
      onClose={() => onOpenChange(false)}
      placement="bottom-start"
      minWidth={minWidth}
      // A field's menu is exactly as wide as the field; a link trigger keeps minWidth.
      matchTriggerWidth={!trigger}
      trigger={
        // A custom trigger (e.g. an "Add substitute" link) turns into the search
        // field while open: the search is always typed in the field itself.
        trigger && !isOpen ? trigger : <ComboboxTrigger
          id={id}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          isInvalid={isInvalid}
          isDisabled={isDisabled}
          onClick={() => onOpenChange(!isOpen)}
          style={trigger ? { width: minWidth } : undefined}
          search={{
            query,
            onQueryChange,
            placeholder: valueLabel || placeholder,
            label: searchLabel,
            onKeyDown: (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (canCreate) onCreate!(query.trim());
                else if (visible.length === 1) onPick(visible[0].value);
              }
            },
          }}
        >
          <span className="pxl-autocomplete__value" data-placeholder={!valueLabel}>
            {valueLabel || placeholder}
          </span>
          <ChevronDown size={16} aria-hidden="true" className="pxl-autocomplete__icon" />
        </ComboboxTrigger>
      }
    >
      <div style={{ ...fill, maxHeight: "var(--mp-sizes-65)", overflowY: "auto" }}>
        {leading && !q && (
          <>
            {leading}
            <PopoverDivider />
          </>
        )}
        {visible.map((o, i) => (
          <Fragment key={o.value}>
          {o.group && o.group !== visible[i - 1]?.group && (
            <div className="pxl-popover-section-title">{o.group}</div>
          )}
          <PopoverListItem isActive={isSelected?.(o.value) ?? false} onClick={() => onPick(o.value)}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--mp-spacing-3)" }}>
              <span>{o.label}</span>
              {o.meta && (
                <Text as="span" size="body-small" style={secondary}>
                  {o.meta}
                </Text>
              )}
            </span>
          </PopoverListItem>
          </Fragment>
        ))}
        {visible.length === 0 && !canCreate && (
          <div style={{ padding: "var(--mp-spacing-2) var(--mp-spacing-3)" }}>
            <Text as="span" size="body" style={secondary}>
              {emptyText}
            </Text>
          </div>
        )}
        {canCreate && (
          <PopoverListItem onClick={() => onCreate!(query.trim())}>
            {createLabel ? createLabel(query.trim()) : `Create "${query.trim()}"`}
          </PopoverListItem>
        )}
      </div>
      {footer && (
        <div
          style={{
            ...fill,
            display: "flex",
            justifyContent: "flex-end",
            padding: "var(--mp-spacing-2) var(--mp-spacing-3) 0",
            borderTop: "var(--mp-border-widths-sm) solid var(--pxl-border-default)",
          }}
        >
          {footer}
        </div>
      )}
    </Popover>
  );
}
