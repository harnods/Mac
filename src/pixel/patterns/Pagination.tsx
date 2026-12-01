'use client';

import { ChevronLeft, ChevronRight } from '../icons';
import { Autocomplete } from '../Autocomplete';
import { Button } from '../Button';
import { Icon } from '../Icon';

export interface PaginationProps {
  /** 1-based current page. */
  page: number;
  /** Total rows across all pages (for the "Showing X–Y of N" range). */
  total: number;
  /** Rows per page — the size the server is returning. */
  perPage: number;
  onPageChange: (page: number) => void;
  /** When both are given, a "Rows per page" selector is shown. */
  perPageOptions?: readonly number[];
  onPerPageChange?: (perPage: number) => void;
  /** Accessible name for the whole control; defaults to "Pagination". */
  label?: string;
}

/**
 * The index-table pager — an optional "Rows per page" selector and "Showing X–Y
 * of N" on the left, "Page X of Y" plus previous/next on the right (ported from
 * erp-app's ErpPagination). Page-based, matching the `page` / `total` / `limit`
 * the paginated list hooks expose. Pairs with a Pixel `Table`.
 */
export function Pagination({
  page,
  total,
  perPage,
  onPageChange,
  perPageOptions,
  onPerPageChange,
  label,
}: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / Math.max(1, perPage)));
  const current = Math.min(Math.max(1, page), pageCount);
  const rangeStart = total === 0 ? 0 : (current - 1) * perPage + 1;
  const rangeEnd = Math.min(current * perPage, total);
  const showPerPage = perPageOptions && perPageOptions.length > 0 && onPerPageChange;

  return (
    <nav className="pagination" aria-label={label ?? 'Pagination'}>
      <div className="pagination__left">
        {showPerPage && (
          <div className="pagination__perpage">
            <span className="pagination__perpage-label">Rows per page</span>
            <Autocomplete
              aria-label="Rows per page"
              isClearable={false}
              isFullWidth={false}
              value={String(perPage)}
              onChange={(v) => {
                if (v) onPerPageChange(Number(v));
              }}
              options={perPageOptions.map((n) => ({ value: String(n), label: String(n) }))}
            />
          </div>
        )}
        <span className="pagination__showing">
          Showing {rangeStart}–{rangeEnd} of {total}
        </span>
      </div>
      <div className="pagination__nav">
        <span className="pagination__page">
          Page {current} of {pageCount}
        </span>
        <Button
          type="button"
          iconOnly
          variant="ghost"
          aria-label="Previous page"
          isDisabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
        >
          <Icon size="sm">
            <ChevronLeft />
          </Icon>
        </Button>
        <Button
          type="button"
          iconOnly
          variant="ghost"
          aria-label="Next page"
          isDisabled={current >= pageCount}
          onClick={() => onPageChange(current + 1)}
        >
          <Icon size="sm">
            <ChevronRight />
          </Icon>
        </Button>
      </div>
    </nav>
  );
}
