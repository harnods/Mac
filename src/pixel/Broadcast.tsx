'use client';

import { type ReactNode } from 'react';
import { Megaphone, Info, AlertTriangle, AlertOctagon, X } from './icons';

export type BroadcastVariant = 'announcement' | 'information' | 'important' | 'critical';

const ICON: Record<BroadcastVariant, typeof Megaphone> = {
  announcement: Megaphone,
  information: Info,
  important: AlertTriangle,
  critical: AlertOctagon,
};

export interface BroadcastProps {
  variant?: BroadcastVariant;
  children?: ReactNode;
  linkLabel?: ReactNode;
  onLinkClick?: () => void;
  onClose?: () => void;
}

/**
 * React port of Pixel 3's `MpBroadcast`
 * (`@mekari/pixel3-theme/src/recipes/broadcast.ts`, `_nextTheme` branch) —
 * a full-width, page-level announcement bar (distinct from `Banner`, which
 * is inline/contained).
 */
export function Broadcast({
  variant = 'announcement',
  children,
  linkLabel,
  onLinkClick,
  onClose,
}: BroadcastProps) {
  const IconComponent = ICON[variant];
  return (
    <div className={`pxl-broadcast pxl-broadcast--${variant}`}>
      <div className="pxl-broadcast__container">
        <div className="pxl-broadcast__wrapper">
          <IconComponent size={18} aria-hidden="true" className="pxl-broadcast__icon" />
          <span className="pxl-broadcast__label">{children}</span>
          {linkLabel && (
            <button type="button" className="pxl-broadcast__link" onClick={onLinkClick}>
              {linkLabel}
            </button>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            className="pxl-broadcast__close"
            onClick={onClose}
            aria-label="Dismiss"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
