'use client';

import {
  Children,
  isValidElement,
  useContext,
  useId,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { useOverlay } from './useOverlay';
import { DrawerContext } from './drawerContext';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../../data/pixelIconBase';

export type DrawerSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';

/*
 * All Drawer styling is plain unlayered CSS in `pixel-library.css`:
 * `.pxl-drawer-overlay` (fixed scrim) and `.pxl-drawer` + `.pxl-drawer--{size}`
 * (the floating panel layout + per-size width). Unlayered is required to beat
 * this app's unlayered resets - same constraint as Modal/Button - and keeps this
 * component consistent with the rest of the library (no styled-system `css()`).
 */

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  size?: DrawerSize;
  isCloseOnEsc?: boolean;
  isCloseOnOverlayClick?: boolean;
  'aria-labelledby'?: string;
  children: ReactNode;
}

/**
 * React port of Pixel 3's `MpDrawer` (docs.mekari.design/components/drawer.html)
 * - a floating panel for a task that keeps the page's context visible behind it
 * (vs. `Modal`, which blocks it). Classes come from `pixel-library.css`, real
 * `--mp-colors-*` tokens throughout.
 *
 * This port is deliberately narrow: it **only opens from the right** (Pixel
 * allows four placements, but this product uses one) and is **always
 * floating** - detached from the edges with a 12px gap and 12px rounded
 * corners, a card lifted off the page. Sizes (sm…full) set its width.
 *
 * `isCloseOnEsc`/`isCloseOnOverlayClick` default `false` - same
 * `rule/modal-drawer-close-explicit-only` override as `Modal`.
 */
export function Drawer({
  isOpen,
  onClose,
  size = 'md',
  isCloseOnEsc = false,
  isCloseOnOverlayClick = false,
  'aria-labelledby': ariaLabelledBy,
  children,
}: DrawerProps) {
  const { containerRef, onOverlayClick } = useOverlay<HTMLDivElement>({
    isOpen,
    onClose,
    isCloseOnEsc,
    isCloseOnOverlayClick,
  });

  if (!isOpen) return null;

  return createPortal(
    <DrawerInner
      onOverlayClick={onOverlayClick}
      containerRef={containerRef}
      size={size}
      ariaLabelledBy={ariaLabelledBy}
    >
      {children}
    </DrawerInner>,
    document.body,
  );
}

/**
 * Renders the overlay + panel. Split out from `Drawer` so `useId()` (which
 * must run unconditionally) is only invoked once the drawer is actually open,
 * and never on the `!isOpen` early-return path.
 */
function DrawerInner({
  onOverlayClick,
  containerRef,
  size,
  ariaLabelledBy,
  children,
}: {
  onOverlayClick: (e: ReactMouseEvent) => void;
  containerRef: RefObject<HTMLDivElement | null>;
  size: DrawerSize;
  ariaLabelledBy?: string;
  children: ReactNode;
}) {
  // Auto-wire an accessible name: generate a stable id and share it through
  // context so <DrawerHeader>'s <h2> renders with the same id, naming the
  // dialog with zero caller changes. An explicit `aria-labelledby` prop wins.
  const autoId = useId();
  const labelledBy = ariaLabelledBy ?? autoId;
  return (
    <DrawerContext.Provider value={{ ariaLabelledBy: labelledBy }}>
      <div className="pxl-drawer-overlay" onClick={onOverlayClick} role="presentation">
        <div
          ref={containerRef}
          className={cx('pxl-drawer', `pxl-drawer--${size}`)}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          tabIndex={-1}
        >
          {children}
        </div>
      </div>
    </DrawerContext.Provider>
  );
}

/**
 * MpDrawerHeader - identical to MpModalHeader: a 44px title row, 12px padding,
 * title on the left and any `<DrawerCloseButton />` lifted to the far right.
 */
export function DrawerHeader({ id, children }: { id?: string; children: ReactNode }) {
  const ctx = useContext(DrawerContext);
  // Explicit `id` prop overrides; otherwise pick up the id Drawer wired into
  // the dialog's aria-labelledby so the heading names the drawer.
  const headingId = id ?? ctx?.ariaLabelledBy;
  const items = Children.toArray(children);
  const closeButton = items.filter((c) => isValidElement(c) && c.type === DrawerCloseButton);
  const title = items.filter((c) => !(isValidElement(c) && c.type === DrawerCloseButton));
  return (
    <div className="pxl-drawer-header">
      <h2 id={headingId} className="pxl-drawer-title">
        {title}
      </h2>
      {closeButton}
    </div>
  );
}

/**
 * MpDrawerCloseButton - the real Pixel `close` glyph (design-system CDN),
 * painted with `icon.default` via a CSS mask, exactly like ModalCloseButton.
 */
export function DrawerCloseButton({ onClose }: { onClose: () => void }) {
  const mask = `url(${PIXEL_ICON_BASE}/close.svg?v=${PIXEL_ICON_VERSION})`;
  return (
    <button type="button" className="pxl-close-btn" onClick={onClose} aria-label="Close">
      <span
        className="pxl-close-btn__glyph"
        style={{ WebkitMaskImage: mask, maskImage: mask }}
        aria-hidden="true"
      />
    </button>
  );
}

export function DrawerBody({ children }: { children: ReactNode }) {
  return <div className="pxl-drawer-body">{children}</div>;
}

export function DrawerFooter({ children }: { children: ReactNode }) {
  return <div className="pxl-drawer-footer">{children}</div>;
}
