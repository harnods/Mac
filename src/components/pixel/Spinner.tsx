import { Loader2 } from './icons';

export type SpinnerSize = 'sm' | 'md';

/**
 * `@mekari/pixel3-theme/src/recipes/spinner.ts` — only sm (20px)/md (24px)
 * exist for real, default `sm`. (Earlier version of this file had an
 * invented `lg` at 28px and defaulted to `md`, neither of which are real.)
 */
const SIZE_PX: Record<SpinnerSize, number> = { sm: 20, md: 24 };

export interface SpinnerProps {
  size?: SpinnerSize;
  /** A real generated `--mp-colors-*` token; defaults to the icon color Pixel uses. */
  color?: string;
  label?: string;
}

/**
 * React port of Pixel 3's `MpSpinner`
 * (`@mekari/pixel3-theme/src/recipes/spinner.ts`) — styled with
 * `pxl-btn__spinner`'s keyframe from `pixel-library.css` (0.45s linear, the
 * real recipe's own animation timing).
 */
export function Spinner({
  size = 'sm',
  color = 'var(--mp-colors-icon-default)',
  label,
}: SpinnerProps) {
  return (
    <Loader2
      size={SIZE_PX[size]}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="pxl-btn__spinner"
      style={{ color }}
    />
  );
}
