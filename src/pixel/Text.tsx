import { type ElementType, type HTMLAttributes, type ReactNode } from 'react';

export type TextSize =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'body'
  | 'body-small'
  | 'label'
  | 'label-small'
  | 'overline';
export type TextWeight = 'regular' | 'semiBold';

const DEFAULT_TAG: Record<TextSize, ElementType> = {
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  body: 'p',
  'body-small': 'p',
  label: 'span',
  'label-small': 'span',
  overline: 'span',
};

export interface TextProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
  as?: ElementType;
  size?: TextSize;
  weight?: TextWeight;
  isStrike?: boolean;
  isLink?: boolean;
  children?: ReactNode;
}

/**
 * React port of Pixel 3's `MpText` (`@mekari/pixel3-theme/src/recipes/text.ts`).
 * Every `size` maps to a real `textStyle` combo (font-size + line-height,
 * `text-styles.ts`) — see `.pxl-text--{size}` in `pixel-library.css` for why
 * those are plain unlayered CSS rather than `css({ textStyle: ... })`.
 */
export function Text({
  as,
  size = 'label',
  weight = 'regular',
  isStrike = false,
  isLink = false,
  className,
  children,
  ...rest
}: TextProps) {
  const Tag = as ?? DEFAULT_TAG[size];
  const classes = [
    'pxl-text',
    `pxl-text--${size}`,
    `pxl-text--weight-${weight}`,
    isStrike && 'pxl-text--strike',
    isLink && 'pxl-text--link',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}
