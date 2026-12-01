import { type ReactNode } from 'react';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../../data/pixelIconBase';

export type ToastVariant = 'success' | 'error' | 'greeting';

export interface ToastProps {
  variant?: ToastVariant;
  children?: ReactNode;
  /** An inline action (e.g. Open, Retry), kept outside the label so a long label
   *  is cut short with an ellipsis without ever hiding the action. */
  action?: ReactNode;
  className?: string;
}

// Pixel icon set (the same assets `<MpIcon name="…" />` renders), painted with
// the variant's semantic icon colour via a CSS mask so it themes correctly —
// `done` (check-in-circle) for success, `error` (x-in-circle) for error.
const VARIANT_ICON: Partial<Record<ToastVariant, string>> = {
  success: 'done-outline',
  error: 'error-outline',
};

/**
 * React port of Pixel 3's `MpToast`
 * (`@mekari/pixel3-theme/src/recipes/toast.ts`, `_nextTheme` branch).
 * Presentational only — visibility/positioning/auto-dismiss is the
 * caller's own state, same as this repo's existing (non-Pixel) `Toast`.
 */
export function Toast({ variant = 'success', children, action, className }: ToastProps) {
  const classes = ['pxl-toast', `pxl-toast--${variant}`, className].filter(Boolean).join(' ');
  // Error/critical toasts interrupt the screen reader (assertive/alert);
  // non-error toasts are announced politely without interrupting.
  const isCritical = variant === 'error';
  const iconFile = VARIANT_ICON[variant];
  return (
    <div
      className={classes}
      role={isCritical ? 'alert' : 'status'}
      aria-live={isCritical ? 'assertive' : 'polite'}
    >
      {iconFile && (
        <span
          className="pxl-toast__icon"
          style={{
            WebkitMaskImage: `url(${PIXEL_ICON_BASE}/${iconFile}.svg?v=${PIXEL_ICON_VERSION})`,
            maskImage: `url(${PIXEL_ICON_BASE}/${iconFile}.svg?v=${PIXEL_ICON_VERSION})`,
          }}
          aria-hidden="true"
        />
      )}
      {/* One line, always: a toast never wraps (owner rule, EVO-359). The full
          text stays readable on hover when a narrow screen cuts it short. */}
      <span
        className="pxl-toast__label"
        title={typeof children === 'string' ? children : undefined}
      >
        {children}
      </span>
      {action}
    </div>
  );
}
