'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Spinner } from '../Spinner';
import { Text } from '../Text';

/**
 * Progressive loading for a table (the second kind of pagination, beside
 * page-by-page UrlPagination): the first `step` rows show, and the next ones
 * load as the user scrolls near the end of the table. Put `footer` right after
 * the table: it holds the spinner that triggers the next batch, then
 * "Showing all N items" once everything is there.
 */
export function useProgressiveRows<T>(
  rows: T[],
  { step = 30, noun = 'items' }: { step?: number; noun?: string } = {},
): { visibleRows: T[]; footer: ReactNode } {
  const [count, setCount] = useState(step);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasMore = count < rows.length;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setCount((c) => c + step);
      },
      // Start loading a little before the end comes into view.
      { rootMargin: '0px 0px 240px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, step, count]);

  const footer =
    rows.length === 0 ? null : hasMore ? (
      <div
        ref={sentinelRef}
        role="status"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--mp-spacing-2)',
          padding: 'var(--mp-spacing-4) 0',
          color: 'var(--mp-colors-text-secondary)',
        }}
      >
        <Spinner size="sm" />
        <Text as="span" size="body-small" style={{ color: 'inherit' }}>
          Loading more…
        </Text>
      </div>
    ) : rows.length > step ? (
      <Text
        as="p"
        size="body-small"
        style={{ textAlign: 'center', padding: 'var(--mp-spacing-4) 0', color: 'var(--mp-colors-text-secondary)' }}
      >
        Showing all {rows.length} {noun}
      </Text>
    ) : null;

  return { visibleRows: rows.slice(0, count), footer };
}
