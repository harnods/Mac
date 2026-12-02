'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

const GAP = 6;
const EDGE = 8;

/**
 * A card that opens over an inline trigger (a name, say) after a short hover
 * or keyboard focus, and stays open while the pointer moves onto it, so its
 * links and buttons can be used. Not on every brush past: it waits
 * `openDelay` ms before opening and `closeDelay` ms before closing.
 * Styled as a Pixel popover; placed below the trigger, flipping above when
 * there's no room.
 */
export function HoverCard({
  trigger,
  children,
  openDelay = 500,
  closeDelay = 200,
  onOpen,
  width = 280,
}: {
  trigger: ReactNode;
  /** The card's content; rendered only while open. */
  children: ReactNode;
  openDelay?: number;
  closeDelay?: number;
  /** Called each time the card opens (e.g. to load its data). */
  onOpen?: () => void;
  width?: number;
}) {
  const [isOpen, setOpen] = useState(false);
  const [style, setStyle] = useState<CSSProperties>({ position: 'fixed', top: 0, left: 0, opacity: 0 });
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const scheduleOpen = () => {
    clear();
    timer.current = setTimeout(() => {
      setOpen(true);
      onOpen?.();
    }, openDelay);
  };
  const scheduleClose = () => {
    clear();
    timer.current = setTimeout(() => setOpen(false), closeDelay);
  };
  useEffect(() => clear, []);

  const place = useCallback(() => {
    const t = triggerRef.current?.getBoundingClientRect();
    const card = cardRef.current;
    if (!t || !card) return;
    const h = card.offsetHeight;
    const below = window.innerHeight - t.bottom;
    const up = below < h + GAP && t.top > below;
    setStyle({
      position: 'fixed',
      width,
      top: up ? Math.max(EDGE, t.top - h - GAP) : t.bottom + GAP,
      left: Math.max(EDGE, Math.min(t.left, window.innerWidth - width - EDGE)),
    });
  }, [width]);

  // Measure-then-place before paint (see Popover).
  useLayoutEffect(() => {
    if (isOpen) place();
  }, [isOpen, place]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onMove = () => place();
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onMove);
    if (cardRef.current) sized?.observe(cardRef.current);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
      sized?.disconnect();
    };
  }, [isOpen, place]);

  return (
    <span
      ref={triggerRef}
      className="pxl-hovercard-trigger"
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
      onFocus={scheduleOpen}
      onBlur={scheduleClose}
    >
      {trigger}
      {isOpen &&
        createPortal(
          <div
            ref={cardRef}
            className="pxl-popover pxl-hovercard"
            style={style}
            onMouseEnter={clear}
            onMouseLeave={scheduleClose}
            // Clicks inside the card mustn't reach a clickable row underneath.
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </div>,
          document.body,
        )}
    </span>
  );
}
