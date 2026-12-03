import { type ReactNode } from 'react';

/**
 * The page's actions pinned to the bottom of the stage while its content
 * scrolls (long working pages like the daily stock count): full stage width,
 * a top line, the stage background. Place it as the last child of the page.
 */
export function StickyActionBar({ children }: { children: ReactNode }) {
  return <div className="pxl-sticky-actions">{children}</div>;
}
