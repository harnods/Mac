import { type ReactNode } from 'react';

export interface FormControlProps {
  label?: ReactNode;
  labelIcon?: ReactNode;
  isRequired?: boolean;
  helpText?: ReactNode;
  errorMessage?: ReactNode;
  isInvalid?: boolean;
  htmlFor?: string;
  /**
   * rule/input-char-counter (Pixel design rules): a
   * length-capped field shows an `n/max` counter at the TOP-RIGHT, aligned to
   * the field's right edge on the label row. Set `maxLength` to render it, and
   * pass the current `valueLength` so the counter stays live. (Cap the field
   * itself with the native `maxLength` attribute on the input.)
   */
  maxLength?: number;
  valueLength?: number;
  children?: ReactNode;
}

/**
 * React port of Pixel 3's `MpFormControl`
 * (`@mekari/pixel3-theme/src/recipes/form-control.ts`, `_nextTheme` branch).
 * Wraps a field (`Input`/`Textarea`/etc.) with a label, required marker,
 * help text, error message, and the ERP character counter — `errorMessage`
 * only renders when `isInvalid` is true, matching the real component's behavior.
 */
export function FormControl({
  label,
  labelIcon,
  isRequired = false,
  helpText,
  errorMessage,
  isInvalid = false,
  htmlFor,
  maxLength,
  valueLength,
  children,
}: FormControlProps) {
  const hasCounter = maxLength != null;

  return (
    <div className="pxl-form-control">
      {(label || hasCounter) && (
        <div className="pxl-form-control__header">
          {label ? (
            <label className="pxl-form-control__label" htmlFor={htmlFor}>
              {label}
              {isRequired && <span className="pxl-form-control__required"> *</span>}
              {labelIcon && <span className="pxl-form-control__label-icon">{labelIcon}</span>}
            </label>
          ) : (
            <span />
          )}
          {hasCounter && (
            <span className="pxl-form-control__counter">
              {valueLength ?? 0}/{maxLength}
            </span>
          )}
        </div>
      )}
      {children}
      {isInvalid && errorMessage ? (
        <div className="pxl-form-control__error">{errorMessage}</div>
      ) : (
        helpText && <div className="pxl-form-control__help">{helpText}</div>
      )}
    </div>
  );
}
