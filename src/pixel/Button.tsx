import NextLink from 'next/link';
import {
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import { Loader2 } from './icons';
import { cx } from './cx';

/** `dangerSubtle`: the soft destructive intent (danger-tinted fill, danger text)
 *  for a destructive action that is not the page's main one — e.g. Disconnect
 *  on a connector page. Like `danger`, it must open a confirm Modal first
 *  (rule/btn-danger-confirm) and carries no icon (rule/btn-danger-no-icon).
 *  `dangerOutline`: a secondary-weight destructive action (white fill, danger text and
 *  border), e.g. "Delete widget" at the foot of a settings tab. Same rules as `danger`:
 *  it opens a confirm Modal first and carries no icon. */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'dangerSubtle'
  | 'dangerOutline'
  | 'tertiary'
  | 'textLink';
export type ButtonSize = 'sm' | 'md';

type SharedProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isDisabled?: boolean;
  isLoading?: boolean;
  /** rule/btn-no-full-width: real ERP call sites don't reach for this — full
   * width is responsive-only, via `ButtonGroup`'s `footer` prop. Kept for
   * parity with the real `MpButton` prop this mirrors. */
  isFullWidth?: boolean;
  /** rule/btn-always-pill: every ERP button is pill-rounded, so this
   * defaults `true` here — unlike upstream `MpButton`, which defaults `false`. */
  isRounded?: boolean;
  /** rule/btn-icon-36: an icon-only button is a 36×36 square holding a 20px
   * icon. Pass the glyph as the child (`<Icon size="sm">` = 20px). */
  iconOnly?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children?: ReactNode;
};

interface ButtonAsButton
  extends SharedProps, Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  as?: 'button';
  /* React 19 passes `ref` as a regular prop, so no `forwardRef` is needed: it
   * rides through `...rest` onto the underlying element. Declared here only so
   * callers that attach a ref (popover triggers, focus management) typecheck. */
  ref?: Ref<HTMLButtonElement>;
}

interface ButtonAsAnchor extends SharedProps, AnchorHTMLAttributes<HTMLAnchorElement> {
  as: 'a';
  ref?: Ref<HTMLAnchorElement>;
}

/** In-app navigation: renders Next's `Link` (client-side routing, prefetch),
 *  styled exactly like every other Button. Use this instead of wrapping a
 *  Link in a button. */
interface ButtonAsLink
  extends SharedProps, Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  as?: undefined;
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
  ref?: Ref<HTMLAnchorElement>;
}

export type PixelButtonProps = ButtonAsButton | ButtonAsAnchor | ButtonAsLink;

/**
 * The Button's class list — the one definition of how a button looks. Use it
 * only where the element cannot be a <Button> (a <label> wrapping a file
 * input); everything else renders <Button>.
 */
export function buttonClassName({
  variant = 'primary',
  size = 'md',
  isFullWidth = false,
  isRounded = true,
  iconOnly = false,
  className,
}: Pick<SharedProps, 'variant' | 'size' | 'isFullWidth' | 'isRounded' | 'iconOnly'> & {
  className?: string;
} = {}): string {
  return variant === 'textLink'
    ? cx('pxl-textlink', 'pxl-textlink--primary', className)
    : cx(
        'pxl-btn',
        `pxl-btn--${variant}`,
        `pxl-btn--${size}`,
        isFullWidth && 'pxl-btn--full',
        isRounded && 'pxl-btn--rounded',
        iconOnly && 'pxl-btn--icon',
        className,
      );
}

/*
 * Button styling is entirely in `pixel-library.css` as plain unlayered CSS —
 * `.pxl-btn` (layout + base), `.pxl-btn--{variant}` (colors), `.pxl-btn--{size}`
 * (padding/font), `.pxl-btn--rounded` (the single-source `--pxl-control-radius`
 * pill), `.pxl-btn--full`. No styled-system `css()`: unlayered rules are needed
 * anyway to beat this app's global unlayered `button {…}` / `* { padding: 0 }`
 * resets, and keeping everything there matches how every other Pixel component
 * here is built.
 */

/**
 * React port of Pixel 3's `MpButton` (docs.mekari.design/components/button.html),
 * with the Pixel Enterprise governance overrides from
 * the Pixel design rules § Buttons (secondary/ghost colors,
 * always-pill default) applied via `.pxl-btn--{variant}` in
 * `pixel-library.css` — see that file's Button section for why colors live
 * there and not in the `css()` calls above.
 *
 * `as="a"` renders an anchor (real `MpButton`'s own `as` prop), used for
 * `variant="textLink"` navigation-like actions.
 */
export function Button(props: PixelButtonProps) {
  const {
    as: _as,
    variant = 'primary',
    size = 'md',
    isDisabled = false,
    isLoading = false,
    isFullWidth = false,
    isRounded = true,
    iconOnly = false,
    leftIcon,
    rightIcon,
    children,
    className,
    ...rest
  } = props;
  // `_as` (above) is only ever read via `props.as` below, to discriminate
  // the union — pulling it out of `rest` here is what keeps it off the
  // eventual DOM node instead of every branch re-destructuring it.
  void _as;

  // rule/btn-danger-no-icon: danger is text-only, always — dropped here
  // rather than left to callers to remember.
  const showLeftIcon = variant !== 'danger' ? leftIcon : undefined;
  const showRightIcon = variant !== 'danger' ? rightIcon : undefined;
  const showSpinnerAsLeftIcon = isLoading && !showRightIcon;
  const hasLeftIcon = Boolean(showSpinnerAsLeftIcon || showLeftIcon);
  const hasRightIcon = Boolean(!isLoading && showRightIcon);
  const hasIcon = hasLeftIcon || hasRightIcon;
  const hasLabel = Boolean(children);
  // rule/btn-*: padding is icon-position-aware only when exactly one side has
  // an icon (see `.pxl-btn--{size}[data-icon-position]` in pixel-library.css,
  // mirroring `@mekari/pixel3-theme`'s real button recipe) — both-sides and
  // no-icon buttons stay symmetric.
  const iconPosition =
    hasLeftIcon && !hasRightIcon ? 'left' : hasRightIcon && !hasLeftIcon ? 'right' : undefined;

  // `variant="textLink"` renders with the exact same classes as the
  // standalone `TextLink` component (`.pxl-textlink`/`.pxl-textlink--*`)
  // instead of the button-family classes below — before this, it had its
  // own separate, drifted styling (no gap/padding/line-height, and a
  // font-size that changed with `size` even though the real MpTextlink
  // recipe has no size variant at all). One real definition, not two.
  const classes = buttonClassName({ variant, size, isFullWidth, isRounded, iconOnly, className });

  const content = (
    <>
      {isLoading ? (
        <Loader2 size={size === 'sm' ? 14 : 16} className="pxl-btn__spinner" aria-hidden="true" />
      ) : (
        showLeftIcon
      )}
      {children}
      {!isLoading && showRightIcon}
    </>
  );

  if ('href' in props && props.as === undefined && typeof props.href === 'string') {
    const { href, prefetch, replace, scroll, ...linkRest } = rest as Omit<ButtonAsLink, keyof SharedProps>;
    return (
      <NextLink
        href={href}
        prefetch={prefetch}
        replace={replace}
        scroll={scroll}
        className={classes}
        aria-disabled={isDisabled || isLoading || undefined}
        data-has-label={hasLabel}
        data-has-icon={hasIcon}
        data-icon-position={iconPosition}
        {...linkRest}
      >
        {content}
      </NextLink>
    );
  }

  if (props.as === 'a') {
    const anchorRest = rest as AnchorHTMLAttributes<HTMLAnchorElement>;
    return (
      <a
        className={classes}
        aria-disabled={isDisabled || isLoading}
        data-has-label={hasLabel}
        data-has-icon={hasIcon}
        data-icon-position={iconPosition}
        {...anchorRest}
      >
        {content}
      </a>
    );
  }

  const { type = 'button', ...buttonRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      type={type}
      className={classes}
      disabled={isDisabled || isLoading}
      data-has-label={hasLabel}
      data-has-icon={hasIcon}
      data-icon-position={iconPosition}
      {...buttonRest}
    >
      {content}
    </button>
  );
}
