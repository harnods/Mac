import { type InputHTMLAttributes, type ReactNode } from 'react';

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: ReactNode;
  description?: ReactNode;
  isInvalid?: boolean;
}

/**
 * React port of Pixel 3's `MpRadio`
 * (`@mekari/pixel3-theme/src/recipes/radio.ts`, `_nextTheme` branch).
 */
export function Radio({
  label,
  description,
  isInvalid = false,
  disabled,
  className,
  id,
  ...rest
}: RadioProps) {
  return (
    <label
      className={['pxl-radio', className].filter(Boolean).join(' ')}
      data-has-description={Boolean(description)}
      data-invalid={isInvalid}
    >
      <input
        type="radio"
        id={id}
        className="pxl-shared__hidden"
        disabled={disabled}
        aria-invalid={isInvalid}
        {...rest}
      />
      <span className="pxl-radio__control">
        <span className="pxl-radio__dot" />
      </span>
      {(label || description) && (
        <span className="pxl-radio__label">
          {label}
          {description && <span className="pxl-radio__description">{description}</span>}
        </span>
      )}
    </label>
  );
}
