'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './Button';

export interface TourStep {
  targetSelector: string;
  title: ReactNode;
  content: ReactNode;
}

export interface TourProps {
  steps: TourStep[];
  currentStep: number;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

/**
 * React port of Pixel 3's `MpTour`
 * (`@mekari/pixel3-theme/src/recipes/tour.ts`, `_nextTheme` branch). The
 * real recipe only styles the overlay/panel slots — spotlight positioning
 * and step navigation are the consuming app's own logic there too, so the
 * spotlight-via-box-shadow-ring technique and panel placement below are
 * this port's own reasonable implementation, not lifted from the recipe.
 */
export function Tour({ steps, currentStep, onNext, onPrev, onClose }: TourProps) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = steps[currentStep];

  useEffect(() => {
    // No active step (empty `steps` or an out-of-range index) — nothing to
    // measure; clear any stale rect and skip wiring listeners.
    if (!step) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRect(null);
      return;
    }
    // Measuring a real DOM node found by selector, not syncing from React
    // state — there's no way to know the target's position without an
    // effect (it's rendered by whatever page embeds this Tour, not by
    // this component).
    const measure = () => {
      const target = document.querySelector(step.targetSelector);
      setRect(target?.getBoundingClientRect() ?? null);
    };
    measure();
    // Keep the spotlight/panel pinned to the target as the page scrolls or
    // resizes. Capture-phase scroll catches scrolling on any ancestor, not
    // just the window.
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [step]);

  // Render nothing rather than crash when there's no active step, or when the
  // target hasn't been measured yet.
  if (!step || !rect) return null;

  const padding = 8;
  const spotlightStyle = {
    top: rect.top - padding,
    left: rect.left - padding,
    width: rect.width + padding * 2,
    height: rect.height + padding * 2,
  };

  return (
    <div className="pxl-tour">
      <div className="pxl-tour__overlay" onClick={onClose} />
      <div className="pxl-tour__spotlight" style={spotlightStyle} />
      <div
        className="pxl-tour__panel"
        style={{ top: rect.bottom + padding + 8, left: Math.max(8, rect.left) }}
      >
        <div className="pxl-tour__panel-title">{step.title}</div>
        <div className="pxl-tour__panel-content">{step.content}</div>
        <div className="pxl-tour__panel-footer">
          <span className="pxl-tour__panel-step">
            {currentStep + 1} / {steps.length}
          </span>
          <div className="pxl-tour__panel-actions">
            <Button variant="ghost" onClick={onClose}>
              Skip
            </Button>
            {currentStep > 0 && (
              <Button variant="secondary" onClick={onPrev}>
                Back
              </Button>
            )}
            <Button variant="primary" onClick={currentStep === steps.length - 1 ? onClose : onNext}>
              {currentStep === steps.length - 1 ? 'Done' : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
