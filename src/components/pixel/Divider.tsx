import { type ReactNode } from 'react';

export type DividerOrientation = 'horizontal' | 'vertical';

export interface DividerProps {
  orientation?: DividerOrientation;
  label?: ReactNode;
  className?: string;
}

/** React port of Pixel 3's `MpDivider` (`@mekari/pixel3-theme/src/recipes/divider.ts`). */
export function Divider({ orientation = 'horizontal', label, className }: DividerProps) {
  if (label) {
    return (
      <div className={['pxl-divider__label', className].filter(Boolean).join(' ')}>{label}</div>
    );
  }
  const classes = ['pxl-divider', `pxl-divider--${orientation}`, className]
    .filter(Boolean)
    .join(' ');
  return <hr className={classes} />;
}
