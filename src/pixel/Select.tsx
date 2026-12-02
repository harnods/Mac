'use client';

import { type ChangeEvent, type CSSProperties, type ReactNode } from 'react';
import { Autocomplete } from './Autocomplete';

export type SelectSize = 'sm' | 'md';

export interface SelectOption {
  value: string;
  label: string;
  isDisabled?: boolean;
  /** A caption under the label in the popover. */
  description?: string;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  /** Called like a native select's change: read `e.target.value`. */
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  id?: string;
  placeholder?: ReactNode;
  isInvalid?: boolean;
  isFullWidth?: boolean;
  disabled?: boolean;
  /** Kept for API compatibility; there is one control height. */
  size?: SelectSize;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
}

/**
 * Pixel 3's select field. Pixel draws every select-like field as the
 * popover `MpAutocomplete` (rule/select-filter-combobox: a native `<select>`
 * is banned), so this renders `Autocomplete`: a closed field, the options in
 * a popover, searchable once the list is long. The API stays select-like
 * (`value`, `onChange(e)` with `e.target.value`) so callers didn't change.
 */
export function Select({
  options,
  value,
  onChange,
  id,
  placeholder,
  isInvalid = false,
  isFullWidth = false,
  disabled = false,
  className,
  style,
  'aria-label': ariaLabel,
}: SelectProps) {
  return (
    <div
      className={['pxl-select-field', isFullWidth && 'pxl-select-field--full', className].filter(Boolean).join(' ')}
      style={style}
    >
      <Autocomplete
        id={id}
        aria-label={ariaLabel}
        options={options}
        value={value || null}
        onChange={(v) => {
          const next = v ?? '';
          // A select-shaped change event: callers read e.target.value.
          onChange?.({ target: { value: next }, currentTarget: { value: next } } as ChangeEvent<HTMLSelectElement>);
        }}
        placeholder={placeholder ?? 'Select'}
        isSearchable={options.length > 10}
        isInvalid={isInvalid}
        isDisabled={disabled}
        isFullWidth
      />
    </div>
  );
}
