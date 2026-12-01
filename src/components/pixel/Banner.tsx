'use client';

import { type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from './icons';

export type BannerVariant = 'info' | 'success' | 'danger' | 'warning';

const VARIANT_ICON: Record<BannerVariant, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  danger: AlertCircle,
  warning: AlertTriangle,
};

// bannerIconSlotRecipe's `color` is a consumer-supplied CSS var
// (`--mp-banner-icon--color`), not baked into the recipe — these are this
// port's own reasonable choice of semantic icon token per variant.
const VARIANT_ICON_COLOR: Record<BannerVariant, string> = {
  info: 'var(--mp-colors-icon-information)',
  success: 'var(--mp-colors-icon-success)',
  danger: 'var(--mp-colors-icon-danger)',
  warning: 'var(--mp-colors-icon-warning)',
};

export interface BannerProps {
  variant?: BannerVariant;
  title?: ReactNode;
  /** Set false to omit the leading status icon. */
  icon?: boolean;
  onClose?: () => void;
  children: ReactNode;
}

/**
 * React port of Pixel 3's `MpBanner` (docs.mekari.design/components/banner.html).
 * Variant names are Pixel's own (info/success/danger/warning), not this
 * app's ADR-21 vocabulary — `/pixel` doesn't consume this app's classes or
 * naming, so there's no reason to inherit that mapping here.
 */
export function Banner({ variant = 'info', title, icon = true, onClose, children }: BannerProps) {
  const Icon = VARIANT_ICON[variant];
  return (
    <div className={`pxl-banner pxl-banner--${variant}`} role="alert">
      {icon && (
        <Icon
          size={18}
          aria-hidden="true"
          style={{ flexShrink: 0, color: VARIANT_ICON_COLOR[variant] }}
        />
      )}
      <div className="pxl-banner__body">
        {title && <div className="pxl-banner__title">{title}</div>}
        {children}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="pxl-banner__close">
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
