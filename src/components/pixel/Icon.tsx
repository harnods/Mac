import { type ReactElement } from 'react';
import { cloneElement } from 'react';

export type IconSize = 'sm' | 'md';

export interface IconProps {
  children: ReactElement<{ size?: number; className?: string }>;
  size?: IconSize;
  className?: string;
}

const PX: Record<IconSize, number> = { sm: 20, md: 24 };

/**
 * React port of Pixel 3's `MpIcon` (`@mekari/pixel3-theme/src/recipes/icon.ts`).
 * The real component takes a Pixel icon name (`MpIcon name="..."`); here the
 * names live in `./icons` (Pixel glyphs under the Lucide names the code uses,
 * rule/icon-pixel-library), and this wraps one of them, applying the
 * sm=20px/md=24px sizing and `currentColor` convention.
 */
export function Icon({ children, size = 'md', className }: IconProps) {
  const px = PX[size];
  return cloneElement(children, {
    size: px,
    className: ['pxl-icon', className, children.props.className].filter(Boolean).join(' '),
  });
}
