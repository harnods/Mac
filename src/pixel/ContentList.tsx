import { type ReactNode } from 'react';
import { cx } from './cx';

export interface ContentListProps {
  /** The field name. */
  label: ReactNode;
  /** The field value (may carry a supporting note beneath it). */
  children: ReactNode;
  /**
   * Horizontal variant — label on the left (fixed 184px column), value on the
   * right. Default is the vertical variant: a 12px label above its value.
   */
  horizontal?: boolean;
  className?: string;
}

/**
 * React port of Pixel 3 Enterprise's **Content list** — a label/value unit for
 * detail surfaces (docs.mekari.design content-list). Two variants:
 *
 * - **Vertical** (default): a 12px label above its 14px value; stack several to
 *   read top-to-bottom, or drop them into a grid.
 * - **Horizontal** (`horizontal`): label left in a 184px column, value right —
 *   the classic left/right detail row.
 *
 * Presentational only, no row rule between entries — group them however the
 * surface needs.
 */
export function ContentList({ label, children, horizontal = false, className }: ContentListProps) {
  return (
    <div
      className={cx('pxl-content-list', horizontal && 'pxl-content-list--horizontal', className)}
    >
      <span className="pxl-content-list__label">{label}</span>
      <div className="pxl-content-list__value">{children}</div>
    </div>
  );
}
