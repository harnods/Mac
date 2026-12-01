'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  cloneElement,
  type CSSProperties,
  type ReactElement,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { fitTooltip } from './tooltipFit';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  content: ReactNode;
  placement?: TooltipPlacement;
  /** Keep the pill to one line (the nav rail, `.pxl-nav1__tooltip`). Every tooltip is a pill. */
  pill?: boolean;
  children: ReactElement<{
    'aria-describedby'?: string;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
    onFocus?: (event: FocusEvent<HTMLElement>) => void;
    onBlur?: () => void;
    onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
  }>;
}

/** Gap between the trigger and the tooltip (Pixel `spacing-2`). */
const GAP = 8;
/** A tap opens a tooltip with nothing to close it (no pointer leaves), so it closes itself. */
export const TOUCH_TOOLTIP_MS = 2000;
/**
 * A tooltip waits this long before it shows, so passing over a control doesn't flash one (owner,
 * 2026-11-02, EVO-419: "jadi tidak annoying").
 */
export const TOOLTIP_DELAY_MS = 500;
/** Within this long of one closing, the next opens at once: scanning a toolbar stays quick. */
export const TOOLTIP_WARM_MS = 300;
/** When the last tooltip closed (any tooltip), for the warm window above. */
let lastClosedAt = 0;
/** A tooltip closed just now: the next one opens without the delay. */
function markTooltipClosed() {
  lastClosedAt = Date.now();
}
function tooltipsWarm(): boolean {
  return Date.now() - lastClosedAt < TOOLTIP_WARM_MS;
}
/** The one tooltip on screen: opening another closes it, so two never show at once. */
let closeOpenTooltip: (() => void) | null = null;

/** Focus that should explain itself: from the keyboard, not a click or a script. */
function keyboardFocus(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * React port of Pixel 3's `MpTooltip`
 * (`@mekari/pixel3-theme/src/recipes/tooltip.ts`, `_nextTheme` branch).
 * Shown on hover/focus of its single child element (cloned to wire the handlers
 * + `aria-describedby`).
 *
 * The tooltip is **portaled to `document.body`** and positioned with `fixed`
 * coordinates measured from the trigger, so it is never clipped by an
 * `overflow` ancestor (e.g. a Drawer or a scroll area) and always layers on top
 * — the earlier inline version was clipped inside drawers.
 *
 * It shows after `TOOLTIP_DELAY_MS` on hover or focus (at once within `TOOLTIP_WARM_MS` of another
 * closing), and closes at once on leave or blur.
 *
 * Every tooltip is a **pill** (rule/tooltip-pill): inverse ground, full end-caps.
 * `pill` only keeps it to one line, as on the nav rail.
 */
export function Tooltip({ content, placement = 'top', pill = false, children }: TooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const id = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const [touched, setTouched] = useState(false);
  // Hover or focus asks for the tooltip; it opens after the delay (at once while another has only
  // just closed), unless the pointer or focus has left by then.
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (!wanted || isOpen) return;
    const timer = window.setTimeout(() => setIsOpen(true), tooltipsWarm() ? 0 : TOOLTIP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [wanted, isOpen]);
  const show = () => setWanted(true);
  const hide = () => {
    setWanted(false);
    if (isOpen) markTooltipClosed();
    setIsOpen(false);
  };
  // Only one at a time (owner, 2026-11-03): this one opening closes whichever was open.
  useEffect(() => {
    if (!isOpen) return;
    const close = () => {
      setWanted(false);
      setIsOpen(false);
    };
    closeOpenTooltip?.();
    closeOpenTooltip = close;
    return () => {
      if (closeOpenTooltip === close) closeOpenTooltip = null;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !touched) return;
    const timer = window.setTimeout(() => {
      setWanted(false);
      setIsOpen(false);
    }, TOUCH_TOOLTIP_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, touched]);

  // Measure the trigger when the tooltip opens and place the portaled box
  // relative to it. `useLayoutEffect` so it is positioned before paint (no flash
  // at the top-left corner).
  useLayoutEffect(() => {
    if (!isOpen || !wrapperRef.current) return;
    const r = wrapperRef.current.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let placed: CSSProperties;
    switch (placement) {
      case 'bottom':
        placed = { top: r.bottom + GAP, left: cx, transform: 'translate(-50%, 0)' };
        break;
      case 'left':
        placed = { top: cy, left: r.left - GAP, transform: 'translate(-100%, -50%)' };
        break;
      case 'right':
        placed = { top: cy, left: r.right + GAP, transform: 'translate(0, -50%)' };
        break;
      case 'top':
      default:
        placed = { top: r.top - GAP, left: cx, transform: 'translate(-50%, -100%)' };
        break;
    }
    // Measure-then-position: the tooltip's coordinates can only be known after
    // the trigger is laid out, so state is set here in a layout effect (before
    // paint). This is the documented measurement exception to the rule.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStyle({ position: 'fixed', ...placed });
  }, [isOpen, placement]);

  // Second pass, still before paint: with the tooltip's own size known, flip it to the other side
  // or shift it along the trigger so it never runs past the window's edge (EVO-395).
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!isOpen || !style || !tip || !wrapperRef.current || style.transform === 'none') return;
    const r = wrapperRef.current.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const fit = fitTooltip(
      r,
      box.width,
      box.height,
      placement,
      window.innerWidth,
      window.innerHeight,
    );
    setStyle({ position: 'fixed', top: fit.top, left: fit.left, transform: 'none' });
  }, [isOpen, style, placement]);

  // Compose with the child's own handlers instead of clobbering them.
  const childProps = children.props;
  const trigger = cloneElement(children, {
    'aria-describedby': isOpen ? id : childProps['aria-describedby'],
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      childProps.onPointerDown?.(event);
      setTouched(event.pointerType === 'touch');
      // A click is the answer to the question the tooltip asked: it goes, and stays gone
      // until the pointer comes back. Touch keeps its own short showing.
      if (event.pointerType !== 'touch') hide();
    },
    onMouseEnter: () => {
      childProps.onMouseEnter?.();
      show();
    },
    onMouseLeave: () => {
      childProps.onMouseLeave?.();
      hide();
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      childProps.onFocus?.(event);
      // Focus moved by a click or by the app (a panel focusing its close button) is not a
      // question: only keyboard focus shows the tooltip.
      if (keyboardFocus(event.currentTarget)) show();
    },
    onBlur: () => {
      childProps.onBlur?.();
      hide();
    },
  });

  return (
    <span className="pxl-tooltip-wrapper" ref={wrapperRef}>
      {trigger}
      {isOpen &&
        style &&
        createPortal(
          <span
            ref={tipRef}
            role="tooltip"
            id={id}
            className={pill ? 'pxl-tooltip pxl-tooltip--pill' : 'pxl-tooltip'}
            style={style}
          >
            {content}
          </span>,
          document.body,
        )}
    </span>
  );
}
