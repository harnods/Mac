import { type InputHTMLAttributes, type ReactNode } from 'react';
import { Check, Minus } from './icons';

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'size'
> {
  label?: ReactNode;
  description?: ReactNode;
  isIndeterminate?: boolean;
  isInvalid?: boolean;
}

/**
 * React port of Pixel 3's `MpCheckbox`
 * (`@mekari/pixel3-theme/src/recipes/checkbox.ts`, `_nextTheme` branch).
 * Real hidden-native-input + styled-span pattern (`.pxl-shared__hidden`),
 * same as the real component — `:checked`/`:disabled`/`:focus-visible` all
 * key off the actual input state via sibling selectors in
 * `pixel-library.css`, not JS-computed classes.
 */
export function Checkbox({
  label,
  description,
  isIndeterminate = false,
  isInvalid = false,
  disabled,
  className,
  id,
  ...rest
}: CheckboxProps) {
  return (
    <label
      className={['pxl-checkbox', className].filter(Boolean).join(' ')}
      data-has-description={Boolean(description)}
      data-invalid={isInvalid}
    >
      <input
        type="checkbox"
        id={id}
        className="pxl-shared__hidden"
        disabled={disabled}
        aria-invalid={isInvalid}
        ref={(node) => {
          if (node) node.indeterminate = isIndeterminate;
        }}
        {...rest}
      />
      <span className="pxl-checkbox__control">
        {isIndeterminate ? (
          <Minus size={12} aria-hidden="true" />
        ) : (
          <Check size={12} aria-hidden="true" />
        )}
      </span>
      {(label || description) && (
        <span className="pxl-checkbox__label">
          {label}
          {description && <span className="pxl-checkbox__description">{description}</span>}
        </span>
      )}
    </label>
  );
}
