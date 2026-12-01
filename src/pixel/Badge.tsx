import { type ReactNode } from 'react';

export type BadgeVariant = 'solid' | 'subtle' | 'indicator';
export type BadgeColor = 'information' | 'completed' | 'warning' | 'critical' | 'announcement';

export interface BadgeProps {
  variant?: BadgeVariant;
  color?: BadgeColor;
  className?: string;
  children?: ReactNode;
}

/**
 * React port of Pixel 3's `MpBadge`
 * (`@mekari/pixel3-theme/src/recipes/badge.ts`, `_nextTheme` branch).
 *
 * The real recipe also has `additionalInformation`/`tableStatus` variants,
 * but per its own `compoundVariants` ordering (later entries override
 * earlier ones for shared variant names) they resolve to the exact same
 * visual output as `solid`/`subtle` respectively — collapsed here rather
 * than reproducing the duplication.
 */
export function Badge({
  variant = 'subtle',
  color = 'information',
  className,
  children,
}: BadgeProps) {
  const classes = ['pxl-badge', `pxl-badge--${variant}`, `pxl-badge--${color}`, className]
    .filter(Boolean)
    .join(' ');
  if (variant === 'indicator') {
    return <span className={classes} aria-hidden="true" />;
  }
  return <span className={classes}>{children}</span>;
}
