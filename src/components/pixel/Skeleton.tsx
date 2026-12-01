import { type CSSProperties, type ReactNode } from 'react';

export interface SkeletonProps {
  isLoading?: boolean;
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  borderRadius?: CSSProperties['borderRadius'];
  className?: string;
  children?: ReactNode;
}

/**
 * React port of Pixel 3's `MpSkeleton` (`@mekari/pixel3-theme/src/recipes/skeleton.ts`).
 *
 * `rule/skeleton-no-animation`: Pixel Enterprise renders a **solid static fill**
 * only — the raw recipe's animated shimmer gradient is removed, not opt-in. So
 * there is no `isAnimated`/`color` prop: every skeleton is the same static block.
 *
 * `rule/skeleton-max-3` / `rule/skeleton-table-3-rows`: compose at most three
 * lines per card (mixed, decreasing widths — e.g. 100% / 60% / 40%) and exactly
 * three rows in a loading table.
 *
 * When `isLoading` is false and `children` is provided, renders the children
 * instead of the block (the recipe's `data-has-children`/`data-loading` compound).
 */
export function Skeleton({
  isLoading = true,
  width,
  height,
  borderRadius,
  className,
  children,
}: SkeletonProps) {
  if (!isLoading && children) {
    return <>{children}</>;
  }
  const classes = ['pxl-skeleton', className].filter(Boolean).join(' ');
  return <div className={classes} style={{ width, height, borderRadius }} aria-hidden="true" />;
}

/** Default mixed, decreasing line widths for a card text block (rule/skeleton-max-3). */
const SKELETON_TEXT_WIDTHS = ['100%', '60%', '40%'];

export interface SkeletonTextProps {
  /** Number of lines, capped at 3 (rule/skeleton-max-3). Default 3. */
  lines?: number;
  /** Per-line widths; defaults to a 100% / 60% / 40% staircase. */
  widths?: string[];
  height?: CSSProperties['height'];
  className?: string;
}

/**
 * A card text placeholder: up to three static lines with mixed, decreasing widths
 * (rule/skeleton-max-3), so the block reads as text rather than a solid slab.
 */
export function SkeletonText({
  lines = 3,
  widths = SKELETON_TEXT_WIDTHS,
  height = 12,
  className,
}: SkeletonTextProps) {
  const count = Math.min(lines, 3);
  return (
    <div className={['pxl-skeleton-text', className].filter(Boolean).join(' ')} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} width={widths[i] ?? widths[widths.length - 1]} height={height} />
      ))}
    </div>
  );
}
