import { type InputHTMLAttributes, type ReactNode } from 'react';

export interface ToggleProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: ReactNode;
  description?: ReactNode;
  isInvalid?: boolean;
}

/**
 * React port of Pixel 3's `MpToggle`
 * (`@mekari/pixel3-theme/src/recipes/toggle.ts`, `_nextTheme` branch).
 */
export function Toggle({
  label,
  description,
  isInvalid = false,
  disabled,
  className,
  id,
  ...rest
}: ToggleProps) {
  return (
    <label
      className={['pxl-toggle', className].filter(Boolean).join(' ')}
      data-has-description={Boolean(description)}
      data-invalid={isInvalid}
    >
      <input
        type="checkbox"
        id={id}
        className="pxl-shared__hidden"
        disabled={disabled}
        aria-invalid={isInvalid}
        {...rest}
      />
      <span className="pxl-toggle__control">
        <span className="pxl-toggle__thumb" />
      </span>
      {(label || description) && (
        <span className="pxl-toggle__label">
          {label}
          {description && <span className="pxl-toggle__description">{description}</span>}
        </span>
      )}
    </label>
  );
}
