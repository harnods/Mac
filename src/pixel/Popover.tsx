'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export interface PopoverListItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isActive?: boolean;
  children?: ReactNode;
}

/** React port of Pixel 3's `MpPopoverListItem` (`_nextTheme` branch). */
export function PopoverListItem({
  isActive = false,
  className,
  children,
  ...rest
}: PopoverListItemProps) {
  return (
    <button
      type="button"
      className={['pxl-popover-list-item', className].filter(Boolean).join(' ')}
      data-active={isActive}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface PopoverProps {
  isOpen: boolean;
  onClose: () => void;
  trigger: ReactNode;
  children?: ReactNode;
  /** `center`: centred on the trigger (Pixel's plain top/bottom placement), e.g. a person card. */
  placement?: 'bottom-start' | 'bottom-end' | 'center';
  /** Which side of the trigger it prefers; it flips when that side has no room. */
  side?: 'bottom' | 'top';
  /** Wider than the 160px default, e.g. 200 for a menu with icons and submenus. */
  minWidth?: number;
  /**
   * The menu is exactly as wide as its trigger (owner, 2026-12-04: a field's
   * menu is always as wide as the field, like Autocomplete's). Overrides minWidth.
   */
  matchTriggerWidth?: boolean;
}

/**
 * React port of Pixel 3's `MpPopover` (+ `MpPopoverList`, presentational —
 * see `PopoverListItem` above for `MpPopoverListItem`)
 * (`@mekari/pixel3-theme/src/recipes/popover.ts`, `isDark=false` variant,
 * `_nextTheme` branch). Closes on outside click or Escape — lighter than
 * `useOverlay` (no scroll lock / focus trap; a popover menu shouldn't block
 * the page the way a modal does).
 */
export function Popover({
  isOpen,
  onClose,
  trigger,
  children,
  placement = 'bottom-start',
  side = 'bottom',
  minWidth: minWidthProp,
  matchTriggerWidth = false,
}: PopoverProps) {
  const minWidth = matchTriggerWidth ? undefined : minWidthProp;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  // Measured at opacity 0, not `visibility: hidden`: a hidden field can't take focus, so an
  // `autoFocus` search inside the menu (the CHATS "+") was dropped on open (2026-11-09).
  // Pinned at 0,0 until measured: unplaced, the menu sat at its static spot past the end
  // of <body>, and the autofocus scrolled the page to it, pushing the top bar (and the
  // "+" itself) out of view (2026-11-12).
  const [style, setStyle] = useState<CSSProperties>({
    position: 'fixed',
    top: 0,
    left: 0,
    opacity: 0,
  });

  // Position the menu with `position: fixed`, anchored to the trigger's rect,
  // so it escapes any `overflow` ancestor (a scrolling table, a drawer body)
  // instead of being clipped by it. Flips above the trigger when there isn't
  // room below, and aligns its right edge to the trigger for `bottom-end`.
  const reposition = useCallback(() => {
    const wrap = wrapperRef.current;
    const menu = menuRef.current;
    if (!wrap || !menu) return;
    const r = wrap.getBoundingClientRect();
    const gap = 4;
    const menuH = menu.offsetHeight;
    const spaceBelow = window.innerHeight - r.bottom;
    const dropUp =
      side === 'top'
        ? !(menuH > 0 && r.top < menuH + gap && spaceBelow > r.top)
        : menuH > 0 && spaceBelow < menuH + gap && r.top > spaceBelow;
    const next: CSSProperties = { position: 'fixed' };
    next.top = dropUp ? Math.max(gap, r.top - menuH - gap) : r.bottom + gap;
    // Never let the menu exceed the viewport width — otherwise a wide popover
    // anchored near an edge (e.g. notifications in the mobile header) spills off
    // the other side. Only bites when the menu is wider than the screen.
    next.maxWidth = window.innerWidth - gap * 2;
    if (matchTriggerWidth) next.width = r.width;
    const menuW = menu.offsetWidth;
    if (placement === 'center') {
      // Centred over the trigger, clamped inside the viewport.
      const centred = r.left + r.width / 2 - menuW / 2;
      next.left = Math.max(gap, Math.min(centred, window.innerWidth - menuW - gap));
    } else if (placement === 'bottom-end') {
      // Align the right edge to the trigger, but never let the left edge fall
      // off-screen (e.g. the wide notifications menu in the mobile header).
      next.right = Math.max(
        gap,
        Math.min(window.innerWidth - r.right, window.innerWidth - menuW - gap),
      );
    } else {
      // Clamp the left so a trigger near the right edge (e.g. the agent picker
      // in the narrow mobile nav) doesn't push the menu off-screen to the right.
      next.left = Math.max(gap, Math.min(r.left, window.innerWidth - menuW - gap));
    }
    setStyle(next);
  }, [placement, side, matchTriggerWidth]);

  // Measure-then-place before paint. The menu unmounts on close, so there is no
  // stale-position state to reset — the next open re-measures synchronously here
  // before the browser paints, so it never flashes at an old spot.
  useLayoutEffect(() => {
    // Reading the trigger's laid-out rect and committing the derived position is
    // exactly what useLayoutEffect is for — the setState runs before paint, so
    // there is no cascading-render flash. (react.dev/reference/react/useLayoutEffect)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isOpen) reposition();
  }, [isOpen, reposition]);

  useEffect(() => {
    if (!isOpen) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      // The menu is portaled to <body>, outside the wrapper — so a click on a
      // menu item is "outside" the wrapper. Guard on the menu too, or the outside
      // handler closes it before the item's own onClick can fire.
      if (wrapperRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      onClose();
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    // Keep the menu pinned to its trigger while the surface behind it moves.
    const onReflow = () => reposition();
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);
    // And while its own content grows or shrinks (a menu that turns into a result): a menu
    // above its trigger keeps its bottom edge on the trigger.
    const sized =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => reposition());
    if (menuRef.current) sized?.observe(menuRef.current);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onReflow);
      window.removeEventListener('scroll', onReflow, true);
      sized?.disconnect();
    };
  }, [isOpen, onClose, reposition]);

  return (
    <div ref={wrapperRef} className="pxl-popover-wrapper">
      {trigger}
      {/* Portaled to <body>: an ancestor with `container-type` (the responsive
          `.pxl-layout`) or a `transform` becomes the containing block for a
          `position: fixed` child, which threw the menu far off-screen. Rendering
          at the body root keeps `fixed` viewport-relative, matching the
          getBoundingClientRect + window.innerWidth math in `reposition`. */}
      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            className={`pxl-popover pxl-popover--${placement}`}
            style={
              minWidth
                ? ({
                    ...style,
                    minWidth,
                    '--pxl-popover-min-width': `${minWidth}px`,
                  } as CSSProperties)
                : style
            }
          >
            <div className="pxl-popover-list">{children}</div>
          </div>,
          document.body,
        )}
    </div>
  );
}
