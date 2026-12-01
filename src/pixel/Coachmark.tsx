'use client';

import { X } from './icons';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { Icon } from './Icon';

export interface CoachmarkAction {
  label: string;
  onClick: () => void;
  /** `danger` for a destructive confirm (e.g. Delete); default primary. */
  variant?: 'primary' | 'danger';
  isLoading?: boolean;
}

export interface CoachmarkProps {
  /** Whether the coach mark should show. It still stays hidden while `anchor` is off-screen. */
  isOpen: boolean;
  /** The element the coach mark points at. */
  anchor: HTMLElement | null;
  title?: ReactNode;
  children: ReactNode;
  /** The one thing to do — the coach mark's reason to exist. */
  primaryAction?: CoachmarkAction;
  /** A quieter action before the primary one, such as a tour's Back: a ghost button. */
  secondaryAction?: CoachmarkAction;
  /** In a tour: this coach mark's place, shown as "1 of 3" beside the title. */
  step?: { index: number; total: number };
  /** `dark`: the inverse surface, as a tooltip's, for an onboarding tour that must stand
   *  out from the page (owner, 2026-11-23). */
  tone?: 'default' | 'dark';
  /** Close for now (the X). */
  onDismiss: () => void;
  /** "Don't show again". Omit to hide the link. */
  onNever?: () => void;
  neverLabel?: string;
  /** Preferred side; flips when there is no room. */
  placement?: 'top' | 'bottom';
  /** Below this viewport width the coach mark becomes a bottom sheet. */
  sheetBelow?: number;
  className?: string;
}

const GAP = 10;
const EDGE = 8;
const PANEL_WIDTH = 300;

interface Placed {
  style: CSSProperties;
  side: 'top' | 'bottom' | 'sheet';
  arrowLeft: number;
}

/** The part of the window the anchor can be seen in: the window, cut down by every
 *  scrolling ancestor (a chat's message list scrolls under its header and strips). */
function visibleArea(anchor: HTMLElement): {
  top: number;
  bottom: number;
  left: number;
  right: number;
} {
  const area = { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
  for (let el = anchor.parentElement; el && el !== document.body; el = el.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(el);
    if (overflowX === 'visible' && overflowY === 'visible') continue;
    const r = el.getBoundingClientRect();
    area.top = Math.max(area.top, r.top);
    area.bottom = Math.min(area.bottom, r.bottom);
    area.left = Math.max(area.left, r.left);
    area.right = Math.min(area.right, r.right);
  }
  return area;
}

/** The whole anchor is in sight: a half-hidden one has nothing to point at. */
function inSight(rect: DOMRect, area: ReturnType<typeof visibleArea>): boolean {
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.top >= area.top &&
    rect.bottom <= area.bottom &&
    rect.left < area.right &&
    rect.right > area.left
  );
}

/**
 * A single contextual hint pointed at one control — the one-step member of
 * Pixel 3's `MpTour` family (`@mekari/pixel3-theme/src/recipes/tour.ts`,
 * `_nextTheme` branch: same panel surface, radius, shadow and type as `Tour`).
 * `Tour` walks several steps behind a spotlight; a coach mark is one step, no
 * overlay, so the page stays usable around it.
 *
 * It never steals focus (it is a hint, not a dialog that blocks), renders
 * nothing while its anchor is off-screen, becomes a bottom sheet on narrow
 * screens so it never covers the composer from the side, and Escape inside it
 * dismisses. Motion is opt-in under `prefers-reduced-motion: no-preference`.
 */
export function Coachmark({
  isOpen,
  anchor,
  title,
  children,
  primaryAction,
  secondaryAction,
  step,
  tone = 'default',
  onDismiss,
  onNever,
  neverLabel = "Don't show again",
  placement = 'bottom',
  sheetBelow = 560,
  className,
}: CoachmarkProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const titleId = useId();
  const bodyId = useId();

  const reposition = useCallback(() => {
    if (!anchor) {
      setPlaced(null);
      return;
    }
    const rect = anchor.getBoundingClientRect();
    // It follows its anchor (owner, 2026-11-03): scrolled out of its list (under a header
    // or a strip), the anchor is gone, and so is the coach mark until it comes back.
    const area = visibleArea(anchor);
    if (!inSight(rect, area)) {
      setPlaced(null);
      return;
    }
    if (window.innerWidth < sheetBelow) {
      setPlaced({ style: { position: 'fixed' }, side: 'sheet', arrowLeft: 0 });
      return;
    }
    const height = panelRef.current?.offsetHeight ?? 0;
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 2 * EDGE);
    // Room measured inside the area the anchor is seen in, so it never opens under a header.
    const roomBelow = area.bottom - rect.bottom;
    const roomAbove = rect.top - area.top;
    const side =
      placement === 'bottom'
        ? roomBelow >= height + GAP || roomBelow >= roomAbove
          ? 'bottom'
          : 'top'
        : roomAbove >= height + GAP || roomAbove >= roomBelow
          ? 'top'
          : 'bottom';
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(EDGE, center - width / 2), window.innerWidth - width - EDGE);
    // Never pinned to the window's edge: it sits against the anchor, wherever that is.
    const top = side === 'bottom' ? rect.bottom + GAP : rect.top - height - GAP;
    setPlaced({
      style: { position: 'fixed', top, left, width },
      side,
      arrowLeft: Math.min(Math.max(16, center - left), width - 16),
    });
  }, [anchor, placement, sheetBelow]);

  // Measure the anchor and the panel before paint, so the coach mark never
  // flashes at a stale spot (same reasoning as Popover).
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isOpen) reposition();
  }, [isOpen, reposition]);

  useEffect(() => {
    if (!isOpen) return;
    const onReflow = () => reposition();
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);
    return () => {
      window.removeEventListener('resize', onReflow);
      window.removeEventListener('scroll', onReflow, true);
    };
  }, [isOpen, reposition]);

  if (!isOpen || !anchor) return null;

  return createPortal(
    <div
      ref={panelRef}
      className={[
        'pxl-coachmark',
        placed ? `pxl-coachmark--${placed.side}` : 'pxl-coachmark--measuring',
        tone === 'dark' ? 'pxl-coachmark--dark' : null,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={placed?.style ?? { position: 'fixed', visibility: 'hidden' }}
      role="dialog"
      aria-modal="false"
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={bodyId}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onDismiss();
      }}
    >
      {placed && placed.side !== 'sheet' && (
        <span
          className="pxl-coachmark__arrow"
          style={{ left: placed.arrowLeft }}
          aria-hidden="true"
        />
      )}
      <div className="pxl-coachmark__header">
        {title && (
          <div id={titleId} className="pxl-coachmark__title">
            {title}
          </div>
        )}
        {step && (
          <span className="pxl-coachmark__step">
            {step.index + 1} of {step.total}
          </span>
        )}
        <Button
          iconOnly
          variant="ghost"
          className="pxl-coachmark__close"
          aria-label="Dismiss"
          onClick={onDismiss}
        >
          <Icon size="sm">
            <X />
          </Icon>
        </Button>
      </div>
      <div id={bodyId} className="pxl-coachmark__content">
        {children}
      </div>
      {(primaryAction || secondaryAction || onNever) && (
        <div className="pxl-coachmark__footer">
          {onNever ? (
            <Button variant="ghost" onClick={onNever}>
              {neverLabel}
            </Button>
          ) : (
            <span />
          )}
          <span className="pxl-coachmark__actions">
            {secondaryAction && (
              <Button variant="ghost" onClick={secondaryAction.onClick}>
                {secondaryAction.label}
              </Button>
            )}
            {primaryAction && (
              <Button
                variant={primaryAction.variant ?? 'primary'}
                isLoading={primaryAction.isLoading}
                onClick={primaryAction.onClick}
              >
                {primaryAction.label}
              </Button>
            )}
          </span>
        </div>
      )}
    </div>,
    document.body,
  );
}
