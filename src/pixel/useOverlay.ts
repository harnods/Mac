'use client';

import { useEffect, useRef } from 'react';

interface UseOverlayOptions {
  isOpen: boolean;
  onClose: () => void;
  /** Pixel default: true. Pass false to require an explicit close control. */
  isCloseOnEsc?: boolean;
  /** Pixel default: true. Pass false to require an explicit close control. */
  isCloseOnOverlayClick?: boolean;
  /** Pixel default: true. */
  isBlockScrollOnMount?: boolean;
  isDisableFocusTrap?: boolean;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared behavior behind Pixel's `MpModal`/`MpDrawer`: Escape to close, a
 * focus trap while open, page-scroll lock, and returning focus to whatever
 * was focused before open — all four are on-by-default in Pixel and this
 * matches that, with the same opt-outs (`is-close-on-esc`,
 * `is-disable-focus-trap`, `is-block-scroll-on-mount`).
 *
 * One hook rather than duplicated in Modal and Drawer, since the two only
 * differ in *how* they're positioned on screen (centered vs. edge-docked),
 * not in this behavior.
 */
export function useOverlay<T extends HTMLElement>({
  isOpen,
  onClose,
  isCloseOnEsc = true,
  isCloseOnOverlayClick = true,
  isBlockScrollOnMount = true,
  isDisableFocusTrap = false,
}: UseOverlayOptions) {
  const containerRef = useRef<T | null>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const container = containerRef.current;
    const focusable = container?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    // Focus moves in (the trap needs it) but draws no ring: nobody pressed a
    // key to get here, so a ring on the × reads as a stray highlight. Tab
    // brings the ring back (`focusVisible`; ignored where unsupported).
    (focusable?.[0] ?? container)?.focus({ focusVisible: false } as FocusOptions);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isCloseOnEsc) {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || isDisableFocusTrap || !container) return;

      const nodes = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    if (isBlockScrollOnMount) document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (isBlockScrollOnMount) document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callbacks/flags read once per open, matching the Pixel props they mirror
  }, [isOpen]);

  function onOverlayClick() {
    if (isCloseOnOverlayClick) onClose();
  }

  return { containerRef, onOverlayClick };
}
