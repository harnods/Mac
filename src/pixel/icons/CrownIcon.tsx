import { type SVGProps } from 'react';

export interface CrownProps extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> {
  size?: number;
}

/**
 * A crown (the account owner's badge). Pixel's set has no crown — the old
 * `Crown` alias pointed at `upgrade`, an arrow in a circle — so this is drawn
 * like the other house glyphs (FlagOff): 24 grid, 1.5 stroke, round joins,
 * currentColor. Owner-requested, 2026-12-02.
 */
export function Crown({ size = 20, ...rest }: CrownProps) {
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
        d="M4 8.5L8.25 12.5L12 5.5L15.75 12.5L20 8.5L18.5 17H5.5L4 8.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M6 20H18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
