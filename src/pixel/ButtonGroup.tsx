import { type ReactNode } from 'react';

export interface ButtonGroupProps {
  /** rule/btn-group-gap-8: buttons sit 8px apart, always — not configurable
   * here, matching the ERP rule against overriding the default `spacing="2"`. */
  isSplit?: boolean;
  /** rule/btn-responsive-footer: right-aligned on desktop; full-width,
   * stacked, primary-on-top under 640px. Keep DOM order primary-last — the
   * CSS reverses it visually on mobile. */
  footer?: boolean;
  children: ReactNode;
}

/**
 * React port of Pixel 3's `MpButtonGroup`. `isSplit` visually joins the
 * first two children (flush shared border) for a split-button trigger +
 * dropdown pair — the dropdown menu itself needs `Popover`, not yet ported,
 * so `isSplit` here only affects the join today.
 */
export function ButtonGroup({ isSplit = false, footer = false, children }: ButtonGroupProps) {
  const classes = [
    'pxl-btn-group',
    isSplit && 'pxl-btn-group--split',
    footer && 'pxl-btn-group--footer',
  ]
    .filter(Boolean)
    .join(' ');
  return <div className={classes}>{children}</div>;
}
