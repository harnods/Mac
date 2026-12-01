import { type CSSProperties } from 'react';

export type ProgressVariant = 'linear' | 'circular';
export type ProgressSize = 'sm' | 'md';
export type ProgressColor = 'brand' | 'success' | 'warning' | 'danger';

export interface ProgressProps {
  value: number;
  variant?: ProgressVariant;
  size?: ProgressSize;
  color?: ProgressColor;
  className?: string;
}

/**
 * React port of Pixel 3's `MpProgress`
 * (`@mekari/pixel3-theme/src/recipes/progress.ts`, `_nextTheme` branch).
 * `circular` ignores `size` — the real recipe only varies `size` for the
 * `linear` slot; circular is fixed at 22px.
 */
export function Progress({
  value,
  variant = 'linear',
  size = 'md',
  color = 'brand',
  className,
}: ProgressProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const style = { '--pxl-progress-width': `${clamped}%` } as CSSProperties;

  if (variant === 'circular') {
    return (
      <div
        className={['pxl-progress', 'pxl-progress--circular', `pxl-progress--${color}`, className]
          .filter(Boolean)
          .join(' ')}
        style={style}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="pxl-progress__circular-base"
          style={{ '--pxl-progress-angle': `${(clamped / 100) * 360}deg` } as CSSProperties}
        >
          <div className="pxl-progress__circular-track" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={['pxl-progress', `pxl-progress--${size}`, className].filter(Boolean).join(' ')}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={`pxl-progress__linear pxl-progress__linear--${color}`} style={style} />
    </div>
  );
}
