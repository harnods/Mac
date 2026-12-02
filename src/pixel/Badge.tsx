import { type ReactNode } from 'react';

/**
 * `additionalInformation` — the status beside a page title (details-page-format.md:
 * `for="additionalInformation"`): Pixel's solid colours. `tableStatus` — a status
 * in a table cell or list: the subtle colours (the default).
 */
export type BadgeVariant = 'solid' | 'subtle' | 'indicator' | 'additionalInformation' | 'tableStatus';

/** What each Pixel `for` resolves to in the recipe's compoundVariants. */
const LOOK: Record<BadgeVariant, 'solid' | 'subtle' | 'indicator'> = {
  solid: 'solid',
  subtle: 'subtle',
  indicator: 'indicator',
  additionalInformation: 'solid',
  tableStatus: 'subtle',
};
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
  const look = LOOK[variant];
  const classes = ['pxl-badge', `pxl-badge--${look}`, `pxl-badge--${color}`, className]
    .filter(Boolean)
    .join(' ');
  if (look === 'indicator') {
    return <span className={classes} aria-hidden="true" />;
  }
  return <span className={classes}>{children}</span>;
}
