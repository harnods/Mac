'use client';

import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from './icons';

export interface CarouselProps {
  slides: ReactNode[];
  index?: number;
  onIndexChange?: (index: number) => void;
  className?: string;
}

/**
 * React port of Pixel 3's `MpCarousel`
 * (`@mekari/pixel3-theme/src/recipes/carousel.ts`, `_nextTheme` branch).
 * Dot indicators aren't in the real recipe's own slots but are standard
 * carousel affordance - added using the same semantic selected/default
 * tokens the rest of this library uses.
 */
export function Carousel({ slides, index, onIndexChange, className }: CarouselProps) {
  const [internalIndex, setInternalIndex] = useState(0);
  const isControlled = index !== undefined;
  const current = isControlled ? index : internalIndex;

  function goTo(next: number) {
    const clamped = (next + slides.length) % slides.length;
    // Uncontrolled: always advance our own state. Controlled: the parent owns
    // `index`, so we leave state alone and let it re-render us. `onIndexChange`
    // fires in both modes so it can be used as a plain change listener.
    if (!isControlled) setInternalIndex(clamped);
    onIndexChange?.(clamped);
  }

  return (
    <div className={['pxl-carousel', className].filter(Boolean).join(' ')}>
      <div className="pxl-carousel__track" style={{ transform: `translateX(-${current * 100}%)` }}>
        {slides.map((slide, i) => (
          <div key={i} className="pxl-carousel__slide">
            {slide}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <>
          <button
            type="button"
            className="pxl-carousel__button pxl-carousel__button--left"
            onClick={() => goTo(current - 1)}
            aria-label="Previous slide"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pxl-carousel__button pxl-carousel__button--right"
            onClick={() => goTo(current + 1)}
            aria-label="Next slide"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
          <div className="pxl-carousel__dots">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                className="pxl-carousel__dot"
                data-active={i === current}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => goTo(i)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
