'use client';

import { type ReactNode } from 'react';
import { X } from './icons';

export type TagVariant = 'gray' | 'red';
export type TagSize = 'sm' | 'md';

export interface TagProps {
  variant?: TagVariant;
  size?: TagSize;
  onClose?: () => void;
  /** Accessible name of the close button; says what is removed when "Remove" alone is ambiguous. */
  closeLabel?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * React port of Pixel 3's `MpTag` (`@mekari/pixel3-theme/src/recipes/tag.ts`,
 * `_nextTheme` branch). The close button is hidden until the tag is
 * hovered/focused — `.pxl-tag:hover .pxl-tag__close` / `:focus-within` in
 * `pixel-library.css`, mirroring the real recipe's `_groupHover`.
 */
export function Tag({
  variant = 'gray',
  size = 'md',
  onClose,
  closeLabel = 'Remove',
  className,
  children,
}: TagProps) {
  const classes = ['pxl-tag', `pxl-tag--${variant}`, `pxl-tag--${size}`, className]
    .filter(Boolean)
    .join(' ');
  return (
    <span className={classes}>
      <span className="pxl-tag__label">{children}</span>
      {onClose && (
        <button type="button" className="pxl-tag__close" onClick={onClose} aria-label={closeLabel}>
          <X size={size === 'sm' ? 12 : 14} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
