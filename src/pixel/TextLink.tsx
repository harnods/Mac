import { type AnchorHTMLAttributes, type ReactNode } from 'react';

export type TextLinkVariant = 'primary' | 'secondary' | 'danger';

export interface TextLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: TextLinkVariant;
  isDisabled?: boolean;
  children?: ReactNode;
}

/**
 * React port of Pixel 3's `MpTextlink`
 * (`@mekari/pixel3-theme/src/recipes/textlink.ts`). Unlike `Button`, this
 * doesn't need a `css()`/unlayered split — its only unlayered-reset
 * collision risk is `color`/`font-family`/`font-size`, all handled the same
 * way as `Button`'s, in `.pxl-textlink` (`pixel-library.css`).
 */
export function TextLink({
  variant = 'primary',
  isDisabled = false,
  className,
  children,
  ...rest
}: TextLinkProps) {
  const classes = ['pxl-textlink', `pxl-textlink--${variant}`, className].filter(Boolean).join(' ');
  return (
    <a className={classes} aria-disabled={isDisabled} {...rest}>
      {children}
    </a>
  );
}
