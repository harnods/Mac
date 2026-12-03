'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Spinner } from '../Spinner';

/**
 * Progressive pagination (docs/patterns/ErpPagination.md → "Progressive
 * pagination"), the second kind beside page-by-page UrlPagination, for tables
 * embedded in a page (line items, related records, long working lists):
 *
 * - shows `step` rows (10) and auto-loads the next batch as the user scrolls
 *   near the end (IntersectionObserver on a sentinel; no Load more button);
 * - with more rows than one batch the table becomes a bordered panel that
 *   scrolls inside itself (sticky header), so the page doesn't grow; with one
 *   batch or less it stays borderless;
 * - "Loading items…" with a spinner sits at the bottom of the scroll while
 *   more remain, and a left-aligned "Showing {shown} of {total} {noun}" row
 *   follows the table.
 *
 *   const { visibleRows, wrap } = useProgressiveRows(rows, { noun: "items" });
 *   {wrap(<Table>…{visibleRows.map(…)}…</Table>)}
 */
export function useProgressiveRows<T>(
  rows: T[],
  {
    step = 10,
    noun = 'items',
    fill = false,
  }: {
    step?: number;
    noun?: string;
    /** The page's main table: it grows to the bottom of the screen (the page's actions pinned under it). */
    fill?: boolean;
  } = {},
): { visibleRows: T[]; wrap: (table: ReactNode) => ReactNode; footer: ReactNode } {
  const [count, setCount] = useState(step);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasMore = count < rows.length;
  const isProgressive = rows.length > step;
  const shown = Math.min(count, rows.length);
  // Whether the panel scrolls: then its last row ends on the count row, which
  // already draws the line (no double border).
  const [overflowing, setOverflowing] = useState(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(el);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    return () => observer?.disconnect();
  }, [shown]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setCount((c) => c + step);
      },
      { root: scrollRef.current, rootMargin: '0px 0px 120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, step, count]);

  const countRow =
    rows.length === 0 ? null : (
      <div className="pxl-progressive__count">
        {/* One row: the singular ("1 of 1 item"). */}
        Showing {shown} of {rows.length} {rows.length === 1 ? noun.replace(/s$/, "") : noun}
      </div>
    );

  const wrap = (table: ReactNode) => (
    <div className="pxl-progressive" data-bordered={isProgressive || undefined} data-fill={fill || undefined} data-overflow={overflowing || undefined}>
      <div ref={scrollRef} className="pxl-progressive__scroll">
        {table}
        {hasMore && (
          <div ref={sentinelRef} role="status" className="pxl-progressive__loading">
            <Spinner size="sm" />
            Loading {noun}…
          </div>
        )}
      </div>
      {countRow}
    </div>
  );

  return { visibleRows: rows.slice(0, count), wrap, footer: null };
}
