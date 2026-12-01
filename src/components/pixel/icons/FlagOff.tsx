import { type SVGProps } from 'react';

export interface FlagOffProps extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> {
  size?: number;
}

/**
 * Unsave (EVO-419): Pixel's `flag-outline` with a slash across it, the way Pixel's `unpin` strikes
 * `pin`. Pixel has no flag-off icon, so this composes its flag path (verbatim from
 * `cdn.mekari.design/icons/flag-outline.svg`) with the same 1.5 stroke and a diagonal, drawn in
 * currentColor like every Pixel glyph. Owner-requested, 2026-11-02.
 */
export function FlagOff({ size = 20, ...rest }: FlagOffProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...rest}
    >
      <path
        d="M5.1499 4H16.3499C19.0499 4 19.6499 5.5 17.7499 7.4L16.5499 8.6C15.7499 9.4 15.7499 10.7 16.5499 11.4L17.7499 12.6C19.6499 14.5 18.9499 16 16.3499 16H5.1499M5.1499 2V22"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeMiterlimit="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3 3L21 21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
