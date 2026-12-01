'use client';

import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useId,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { useOverlay } from './useOverlay';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../../data/pixelIconBase';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';

/*
 * All Modal styling is plain unlayered CSS in `pixel-library.css`:
 * `.pxl-modal-overlay` (fixed full-screen flex scrim) and `.pxl-modal` +
 * `.pxl-modal--{size}` (the panel layout + per-size max-width). Unlayered is
 * required anyway to beat this app's unlayered resets - the same cascade-layers
 * constraint documented in `Button.tsx` - and keeping it all there matches the
 * rest of the library (no styled-system `css()`).
 */

interface ModalContextValue {
  size: ModalSize;
  onClose: () => void;
  containerRef: RefObject<HTMLDivElement | null>;
  ariaLabelledBy?: string;
}

const ModalContext = createContext<ModalContextValue | null>(null);

function useModalContext(component: string): ModalContextValue {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error(`<${component}> must be rendered inside <Modal>.`);
  return ctx;
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  size?: ModalSize;
  isCloseOnEsc?: boolean;
  isCloseOnOverlayClick?: boolean;
  children: ReactNode;
}

/**
 * React port of Pixel 3's `MpModal` (docs.mekari.design/components/modal.html)
 * - an overlay dialog for a focused, interrupting task. The subcomponent shape
 * mirrors `@mekari/pixel3` exactly:
 *
 *   <Modal isOpen size="md">
 *     <ModalContent>
 *       <ModalHeader>Title <ModalCloseButton /></ModalHeader>
 *       <ModalBody>…</ModalBody>
 *       <ModalFooter><ButtonGroup footer>…</ButtonGroup></ModalFooter>
 *     </ModalContent>
 *   </Modal>
 *
 * `ModalContent` is the surface panel (MpModalContent); `Modal` owns the
 * portal, overlay, and open/close behavior and passes `size`/`onClose` down
 * through context so `ModalContent` and `ModalCloseButton` need no repeated
 * props. Every class comes from `pixel-library.css`, styled with the generated
 * `--mp-colors-*` tokens.
 *
 * There is no centered mode: the panel is always pinned 80px from the top of
 * the viewport (`rule/modal-top-80`), matching Pixel's non-full recipe. A
 * `full`-size modal fills the screen instead.
 *
 * `isCloseOnEsc`/`isCloseOnOverlayClick` default `false` here - NOT MpModal's
 * own raw-Pixel default of `true`. `rule/modal-drawer-close-explicit-only` is
 * one of the most commonly-violated defaults the ERP app calls out: only an
 * explicit ×/Cancel/Save should dismiss a modal, never Esc or an overlay
 * click, so callers opt back IN when they genuinely want that.
 */
export function Modal({
  isOpen,
  onClose,
  size = 'md',
  isCloseOnEsc = false,
  isCloseOnOverlayClick = false,
  children,
}: ModalProps) {
  const { containerRef, onOverlayClick } = useOverlay<HTMLDivElement>({
    isOpen,
    onClose,
    isCloseOnEsc,
    isCloseOnOverlayClick,
  });

  if (!isOpen) return null;

  return createPortal(
    <ModalContext.Provider value={{ size, onClose, containerRef }}>
      <div className="pxl-modal-overlay" onClick={onOverlayClick} role="presentation">
        {children}
      </div>
    </ModalContext.Provider>,
    document.body,
  );
}

/**
 * MpModalContent - the surface panel that holds Header/Body/Footer. Reads
 * `size` from context, attaches the focus-trap container ref, and stops
 * overlay-click propagation so a click inside the panel never dismisses.
 */
export function ModalContent({ children }: { children: ReactNode }) {
  const ctx = useModalContext('ModalContent');
  const { size, containerRef } = ctx;
  // Auto-wire an accessible name: generate a stable id and share it through
  // context so <ModalHeader>'s <h2> renders with the same id, giving the
  // dialog its name with zero caller changes. An explicit `ariaLabelledBy`
  // passed via context still wins as an override.
  const autoId = useId();
  const labelledBy = ctx.ariaLabelledBy ?? autoId;
  return (
    <ModalContext.Provider value={{ ...ctx, ariaLabelledBy: labelledBy }}>
      <div
        ref={containerRef}
        className={cx('pxl-modal', `pxl-modal--${size}`)}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </ModalContext.Provider>
  );
}

/**
 * MpModalHeader - the title row. The title text is rendered in an `<h2>` on the
 * left; any `<ModalCloseButton />` passed as a child is lifted out to the far
 * right of the row (flex `space-between`), matching Pixel where the × sits in
 * the top-right corner of the header. Keeping the button OUT of the heading
 * also keeps the dialog's accessible name clean.
 */
export function ModalHeader({ id, children }: { id?: string; children: ReactNode }) {
  const ctx = useContext(ModalContext);
  // Explicit `id` prop overrides; otherwise pick up the id ModalContent wired
  // into the dialog's aria-labelledby so the two always match.
  const headingId = id ?? ctx?.ariaLabelledBy;
  const items = Children.toArray(children);
  const closeButton = items.filter((c) => isValidElement(c) && c.type === ModalCloseButton);
  const title = items.filter((c) => !(isValidElement(c) && c.type === ModalCloseButton));
  return (
    <div className="pxl-modal-header">
      <h2 id={headingId} className="pxl-modal-title">
        {title}
      </h2>
      {closeButton}
    </div>
  );
}

/**
 * MpModalCloseButton. Prop-less by default - it reads `onClose` from the Modal
 * context, matching Pixel where `<MpModalCloseButton />` takes no handler. An
 * explicit `onClose` still overrides (kept for existing callers).
 *
 * The glyph is the real Pixel `close` icon served from the design-system CDN
 * (the same asset `<MpIcon name="close" />` renders), painted with the button's
 * `icon.default` colour via a CSS mask so it themes and hover-states correctly.
 */
export function ModalCloseButton({ onClose }: { onClose?: () => void } = {}) {
  const ctx = useContext(ModalContext);
  const handleClose = onClose ?? ctx?.onClose;
  const mask = `url(${PIXEL_ICON_BASE}/close.svg?v=${PIXEL_ICON_VERSION})`;
  return (
    <button type="button" className="pxl-close-btn" onClick={handleClose} aria-label="Close">
      <span
        className="pxl-close-btn__glyph"
        style={{ WebkitMaskImage: mask, maskImage: mask }}
        aria-hidden="true"
      />
    </button>
  );
}

export function ModalBody({ children }: { children: ReactNode }) {
  return <div className="pxl-modal-body">{children}</div>;
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <div className="pxl-modal-footer">{children}</div>;
}
