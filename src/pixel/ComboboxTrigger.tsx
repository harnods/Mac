import { type ButtonHTMLAttributes, type KeyboardEvent, type Ref } from 'react';
import { cx } from './cx';
import { X } from './icons';

export interface ComboboxSearch {
  query: string;
  onQueryChange: (query: string) => void;
  /** Shown in the empty search field: the current value, else the field's placeholder. */
  placeholder?: string;
  /** Accessible name of the search field. */
  label?: string;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}

export interface ComboboxTriggerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  isInvalid?: boolean;
  isDisabled?: boolean;
  ref?: Ref<HTMLButtonElement>;
  /**
   * Search in the field itself, like Autocomplete (owner rule: the search
   * lives in the autocomplete, never inside the popover). While the menu is
   * open (`aria-expanded`), the field turns into the search input.
   */
  search?: ComboboxSearch;
}

/**
 * The closed field of a combobox whose menu the caller draws (type-to-create
 * pickers: category, unit, location, …). It is Autocomplete's own control —
 * same `pxl-autocomplete__control` class, so it reads the same tokens and
 * changes with it. A combobox is a field, never a Button.
 */
export function ComboboxTrigger({
  isInvalid = false,
  isDisabled = false,
  className,
  children,
  type = 'button',
  search,
  style,
  ...rest
}: ComboboxTriggerProps) {
  const open = rest['aria-expanded'] === true || rest['aria-expanded'] === 'true';

  if (open && search) {
    return (
      <div
        className={cx('pxl-autocomplete__control', className)}
        data-open
        data-invalid={isInvalid}
        style={style}
      >
        <input
          id={rest.id}
          role="combobox"
          aria-expanded
          aria-autocomplete="list"
          aria-label={search.label ?? rest['aria-label']}
          className="pxl-autocomplete__search"
          // The search takes focus as the menu opens.
          autoFocus
          value={search.query}
          placeholder={search.placeholder}
          onChange={(e) => search.onQueryChange(e.target.value)}
          onKeyDown={search.onKeyDown}
        />
        <span className="pxl-autocomplete__icons">
          <span
            role="button"
            tabIndex={-1}
            className="pxl-autocomplete__clear"
            aria-label="Reset search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => search.onQueryChange('')}
          >
            <X size={16} aria-hidden="true" />
          </span>
        </span>
      </div>
    );
  }

  return (
    <button
      type={type}
      role="combobox"
      className={cx('pxl-autocomplete__control', className)}
      data-open={open}
      data-invalid={isInvalid}
      data-disabled={isDisabled}
      disabled={isDisabled}
      style={style}
      {...rest}
    >
      {children}
    </button>
  );
}
