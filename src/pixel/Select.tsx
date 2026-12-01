import { type ReactNode, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from './icons';

export type SelectSize = 'sm' | 'md';

export interface SelectOption {
  value: string;
  label: string;
  isDisabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: SelectSize;
  isInvalid?: boolean;
  isFullWidth?: boolean;
  options: SelectOption[];
  placeholder?: ReactNode;
}

/**
 * React port of Pixel 3's `MpSelect`
 * (`@mekari/pixel3-theme/src/recipes/select.ts`, `outline`, `_nextTheme`
 * branch) — same colors/sizes as `Input`'s real recipe, native `<select>`
 * underneath rather than a custom listbox (the real component's
 * `MpSelectClear`/multi-select combobox behavior isn't ported here).
 */
export function Select({
  size = 'md',
  isInvalid = false,
  isFullWidth = false,
  options,
  placeholder,
  disabled,
  className,
  ...rest
}: SelectProps) {
  const classes = [
    'pxl-select',
    `pxl-select--${size}`,
    isFullWidth && 'pxl-select--full',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} data-invalid={isInvalid} data-disabled={disabled}>
      <select
        className="pxl-select__control"
        disabled={disabled}
        aria-invalid={isInvalid}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled hidden>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.isDisabled}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} aria-hidden="true" className="pxl-select__arrow" />
    </div>
  );
}
