import { type ReactNode, type TextareaHTMLAttributes } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  isInvalid?: boolean;
  isFullWidth?: boolean;
  /**
   * An action bar rendered INSIDE the field box, below a divider — e.g. an
   * "AI Optimize" button. When set, the border moves to the wrapper and the
   * `<textarea>` becomes seamless, so the footer sits flush inside the one box
   * (matching the ERP AI-assist textarea).
   */
  footer?: ReactNode;
}

/**
 * React port of Pixel 3's `MpTextarea`
 * (`@mekari/pixel3-theme/src/recipes/textarea.ts` — just `min-height`/`resize`;
 * colors/border reuse `Input`'s real outline-variant recipe, since
 * `MpTextarea` composes on top of the same base control in the real library).
 *
 * No `size` prop: Pixel form fields are md height only (`rule/form-size-md-only`,
 * Pixel design rules) — there is deliberately no `sm`.
 * A character counter + error caption are provided by wrapping in `FormControl`
 * (`maxLength`/`valueLength`, `isInvalid`/`errorMessage`), per
 * `rule/input-char-counter` (default cap 250 for description fields).
 */
export function Textarea({
  isInvalid = false,
  isFullWidth = false,
  footer,
  disabled,
  className,
  // Textareas never show a placeholder (owner rule, 2026-12-03).
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  placeholder: _placeholder,
  ...rest
}: TextareaProps) {
  const textarea = (
    <textarea
      className={[
        'pxl-textarea',
        footer && 'pxl-textarea--seamless',
        isFullWidth && !footer && 'pxl-textarea--full',
        !footer ? className : undefined,
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled}
      aria-invalid={isInvalid}
      {...rest}
    />
  );

  if (!footer) return textarea;

  return (
    <div
      className={['pxl-textarea-box', isFullWidth && 'pxl-textarea-box--full', className]
        .filter(Boolean)
        .join(' ')}
      data-invalid={isInvalid}
      data-disabled={disabled}
    >
      {textarea}
      <div className="pxl-textarea__footer">{footer}</div>
    </div>
  );
}
