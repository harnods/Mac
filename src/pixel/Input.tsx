'use client';

import { useLayoutEffect, useRef, type ChangeEvent, type InputHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { Search as SearchIcon, X } from './icons';

export type InputVariant = 'default' | 'search';

// rule/form-size-md-only (Pixel design rules): Pixel form fields
// are md height only — there is deliberately NO `sm` size on this control.
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'prefix'> {
  /**
   * `search` = the rounded-pill filter search field (`rule/filter-bar-search-pill`,
   * Pixel design rules): a leading search icon and a clear (×)
   * shown only when it has a value, in a 999px pill box. `default` = the plain
   * square field.
   */
  variant?: InputVariant;
  isInvalid?: boolean;
  isFullWidth?: boolean;
  /**
   * Left addon segment — Pixel 3's `MpInputLeftAddon` (currency, unit, protocol…).
   * With `hasAddonBackground` it renders as the filled gray `has-background` segment
   * (`rule/table-form-money-prefix` uses this for the `Rp` prefix).
   */
  prefix?: ReactNode;
  /** Right addon segment — Pixel 3's `MpInputRightAddon` (unit, `%`…). */
  suffix?: ReactNode;
  /** Fill the prefix/suffix addon with the gray `MpInputAddon has-background` fill. */
  hasAddonBackground?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  isClearable?: boolean;
  onClear?: () => void;
  /**
   * Show thousands separators while typing (35.500; decimals after a comma,
   * 0,5). On by default for `inputMode="decimal"` and for an "Rp" prefix (owner
   * rule: every thousands has a dot). The value passed to `onChange` stays
   * plain (35500, 0.5), so callers parse it as before.
   */
  thousands?: boolean;
}

/** "35500.5" → "35.500,5": dots between thousands, a comma before decimals. */
export function formatThousands(raw: string): string {
  const v = String(raw ?? '');
  if (!v) return v;
  const neg = v.startsWith('-');
  const body = neg ? v.slice(1) : v;
  const sep = body.search(/[.,]/);
  const int = sep === -1 ? body : body.slice(0, sep);
  const dec = sep === -1 ? null : body.slice(sep + 1);
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + grouped + (dec !== null ? ',' + dec : '');
}

/** What the user sees → the plain value: drop the dots, the comma becomes ".". */
function unformatThousands(shown: string): string {
  return shown.replace(/\./g, '').replace(',', '.');
}

/**
 * React port of Pixel 3's `MpInput` (`@mekari/pixel3-theme/src/recipes/input.ts`,
 * `outline` variant, `_nextTheme` branch), plus the `MpInputGroup` /
 * `MpInputLeftAddon` / `MpInputRightAddon` prefix/suffix addons from the same
 * recipe file (`inputGroupSlotRecipe`/`inputAddonSlotRecipe`), and the ERP
 * rounded-pill `search` variant from `rule/filter-bar-search-pill`.
 *
 * The bordered box lives on the `.pxl-input` wrapper (not the `<input>`) so the
 * addons dock flush inside the same border — mirroring erp.css's `.filter-search`
 * and the real `MpInputGroup`'s docked-addon layout.
 */
export function Input({
  variant = 'default',
  isInvalid = false,
  isFullWidth = false,
  prefix,
  suffix,
  hasAddonBackground = false,
  leftIcon,
  rightIcon,
  isClearable = false,
  onClear,
  disabled,
  className,
  value,
  // Text fields never show a placeholder (owner rule); only search fields do.
  placeholder,
  thousands,
  onChange,
  ...rest
}: InputProps) {
  const formatted =
    thousands ?? (rest.inputMode === 'decimal' || (typeof prefix === 'string' && /Rp/.test(prefix)));
  const inputRef = useRef<HTMLInputElement | null>(null);
  // Keep the caret after the same digit once the dots move around.
  const caretDigits = useRef<number | null>(null);
  const restoreCaret = () => {
    const el = inputRef.current;
    if (!formatted || !el || caretDigits.current == null || document.activeElement !== el) return;
    let count = 0;
    let pos = 0;
    while (pos < el.value.length && count < caretDigits.current) {
      if (/[\d,]/.test(el.value[pos])) count += 1;
      pos += 1;
    }
    el.setSelectionRange(pos, pos);
  };
  useLayoutEffect(restoreCaret);
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (formatted) {
      const shown = e.target.value;
      const caret = e.target.selectionStart ?? shown.length;
      caretDigits.current = shown.slice(0, caret).replace(/[^\d,]/g, '').length;
      e.target.value = unformatThousands(shown);
    }
    onChange?.(e);
    // Also when nothing re-renders (e.g. a dot was deleted): React puts the
    // value back and the caret would jump to the end.
    if (formatted)
      requestAnimationFrame(() => {
        restoreCaret();
        caretDigits.current = null;
      });
  };
  const shownValue = formatted && (typeof value === 'string' || typeof value === 'number') ? formatThousands(String(value)) : value;
  const isSearch = variant === 'search';
  // The search variant always carries a leading search icon and is clearable —
  // callers don't opt into those separately.
  const resolvedLeftIcon = isSearch
    ? (leftIcon ?? <SearchIcon size={16} aria-hidden="true" />)
    : leftIcon;
  const resolvedClearable = isSearch ? true : isClearable;
  const showClear = resolvedClearable && Boolean(value);

  const classes = [
    'pxl-input',
    `pxl-input--${variant}`,
    isFullWidth && 'pxl-input--full',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const addonBg = hasAddonBackground ? ' pxl-input__addon--filled' : '';

  // The clear (×) empties the field and puts the cursor back in it. With no `onClear`, it empties
  // it the way typing would, so the caller's `onChange` sees an empty value (2026-11-03: a search
  // without `onClear` had an × that did nothing).
  const clear = (e: MouseEvent<HTMLButtonElement>) => {
    const field = e.currentTarget.parentElement?.querySelector('input');
    if (onClear) onClear();
    else if (field) {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setValue?.call(field, '');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    field?.focus();
  };

  return (
    <div className={classes} data-invalid={isInvalid} data-disabled={disabled}>
      {prefix != null && (
        <span className={`pxl-input__addon pxl-input__addon--prefix${addonBg}`}>{prefix}</span>
      )}
      {resolvedLeftIcon && (
        <span className="pxl-input__icon pxl-input__icon--left">{resolvedLeftIcon}</span>
      )}
      <input
        className="pxl-input__control"
        // Every search field reads "Search..." (owner, 2026-12-01); a caller may still pass its own.
        // Other text fields never have a placeholder (owner, 2026-12-03).
        placeholder={isSearch ? (placeholder ?? 'Search...') : undefined}
        disabled={disabled}
        aria-invalid={isInvalid}
        value={shownValue}
        ref={inputRef}
        onChange={handleChange}
        {...rest}
      />
      {showClear && (
        <button
          type="button"
          className="pxl-input__clear"
          onClick={clear}
          aria-label="Clear"
          tabIndex={-1}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
      {rightIcon && !showClear && (
        <span className="pxl-input__icon pxl-input__icon--right">{rightIcon}</span>
      )}
      {suffix != null && (
        <span className={`pxl-input__addon pxl-input__addon--suffix${addonBg}`}>{suffix}</span>
      )}
    </div>
  );
}
