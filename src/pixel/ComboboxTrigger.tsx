import { type ButtonHTMLAttributes, type Ref } from 'react';
import { cx } from './cx';

export interface ComboboxTriggerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  isInvalid?: boolean;
  isDisabled?: boolean;
  ref?: Ref<HTMLButtonElement>;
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
  ...rest
}: ComboboxTriggerProps) {
  const open = rest['aria-expanded'] === true || rest['aria-expanded'] === 'true';
  return (
    <button
      type={type}
      role="combobox"
      className={cx('pxl-autocomplete__control', className)}
      data-open={open}
      data-invalid={isInvalid}
      data-disabled={isDisabled}
      disabled={isDisabled}
      {...rest}
    >
      {children}
    </button>
  );
}
