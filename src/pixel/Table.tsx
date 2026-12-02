'use client';

import {
  useState,
  type ReactNode,
  type TdHTMLAttributes,
  type ThHTMLAttributes,
  type HTMLAttributes,
} from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from './icons';
import { cx } from './cx';
import { Button } from './Button';
import { Popover, PopoverListItem } from './Popover';
import { Skeleton } from './Skeleton';

export type TableAlign = 'left' | 'right' | 'center';

/** Sort direction + column type for `TableSortMenu` (text A–Z, number Low→High,
 *  date Oldest→Newest). Mirrors the app's `useTableSort` hook shapes. */
export type TableSortDir = 'asc' | 'desc';
export type TableSortType = 'text' | 'number' | 'date';

/**
 * The Pixel **Table** — the source-of-truth data table for ERP surfaces.
 *
 * A thin, compositional wrapper over the semantic `<table>` elements that bakes
 * in the enterprise table spec so every table in the app agrees:
 *
 * - **Header row is 28px**, `12px / semibold`, **UPPERCASE** caption.
 * - **Body cells** pad `10px` top/bottom, are `14px regular`, **top-aligned**,
 *   and carry **no bold** — every value reads at the same weight.
 * - The header **sticks** while the body scrolls; `<Table>` owns the horizontal
 *   scroll container so a wide table never pushes the page sideways.
 * - Rows are **static by default** (no whole-row click affordance). Pass
 *   `interactive` only when the entire row is a link/target.
 *
 * Compose it like HTML: `Table > TableHead > TableRow > TableHeaderCell` and
 * `Table > TableBody > TableRow > TableCell`. Numeric columns take
 * `align="right"` on both the header and the body cell.
 */
export interface TableProps extends HTMLAttributes<HTMLTableElement> {
  children: ReactNode;
}

export function Table({ children, className, ...rest }: TableProps) {
  return (
    <div className="pxl-datatable-scroll">
      <table className={cx('pxl-datatable', className)} {...rest}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({
  children,
  className,
  ...rest
}: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead className={cx('pxl-datatable__head', className)} {...rest}>
      {children}
    </thead>
  );
}

export function TableBody({
  children,
  className,
  ...rest
}: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={cx('pxl-datatable__body', className)} {...rest}>
      {children}
    </tbody>
  );
}

export interface TableRowProps extends HTMLAttributes<HTMLTableRowElement> {
  /** Whole-row is a target (adds a hover/pointer affordance). Default static. */
  interactive?: boolean;
  /** Row is checked in a bulk-select table (tints the row). */
  selected?: boolean;
}

export function TableRow({
  children,
  className,
  interactive = false,
  selected = false,
  ...rest
}: TableRowProps) {
  return (
    <tr
      className={cx(
        'pxl-datatable__row',
        interactive && 'pxl-datatable__row--interactive',
        selected && 'pxl-datatable__row--selected',
        className,
      )}
      aria-selected={selected || undefined}
      {...rest}
    >
      {children}
    </tr>
  );
}

export interface TableHeaderCellProps extends ThHTMLAttributes<HTMLTableCellElement> {
  align?: TableAlign;
}

export function TableHeaderCell({
  children,
  className,
  align = 'left',
  ...rest
}: TableHeaderCellProps) {
  return (
    <th
      scope="col"
      className={cx(
        'pxl-datatable__th',
        align !== 'left' && `pxl-datatable__th--${align}`,
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

export interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  align?: TableAlign;
}

export function TableCell({ children, className, align = 'left', ...rest }: TableCellProps) {
  return (
    <td
      className={cx(
        'pxl-datatable__td',
        align !== 'left' && `pxl-datatable__td--${align}`,
        className,
      )}
      {...rest}
    >
      {children}
    </td>
  );
}

/**
 * A row-select checkbox (or the header's select-all) as part of the first
 * cell, before its content: tables have no column of their own for the
 * checkbox. Clicks on the checkbox don't reach a clickable row.
 */
export function TableSelectLead({
  control,
  align = 'center',
  children,
}: {
  control?: ReactNode;
  /** `top`: on the first line, for content of two lines (a name over a caption). */
  align?: 'center' | 'top';
  children: ReactNode;
}) {
  if (!control) return <>{children}</>;
  return (
    <span className="pxl-datatable__lead" data-align={align}>
      <span className="pxl-datatable__lead-control" onClick={(e) => e.stopPropagation()}>
        {control}
      </span>
      <span className="pxl-datatable__lead-body">{children}</span>
    </span>
  );
}

const SORT_LABELS: Record<TableSortType, { asc: string; desc: string }> = {
  text: { asc: 'A – Z', desc: 'Z – A' },
  number: { asc: 'Low to high', desc: 'High to low' },
  date: { asc: 'Oldest first', desc: 'Newest first' },
};

export interface TableSortMenuProps {
  /** This column's sort key (matches the key the table sorts by). */
  colKey: string;
  sortType: TableSortType;
  /** The table's active sort key ('' when unsorted) and direction. */
  sortKey: string;
  sortDir: TableSortDir;
  /** Apply a sort; an empty `key` clears it (back to the source order). */
  onSortChange: (key: string, dir: TableSortDir) => void;
}

/**
 * The column-header sort affordance: a 24px ghost icon button that fits the 28px
 * header row (hidden until the header is hovered, kept visible while its column
 * is the active sort), opening a `Popover` of directions read by column type.
 * Picking the already-active direction clears the sort. Wrap it next to the
 * caption with `<span className="pxl-datatable__sort-head">`.
 */
export function TableSortMenu({
  colKey,
  sortType,
  sortKey,
  sortDir,
  onSortChange,
}: TableSortMenuProps) {
  const [open, setOpen] = useState(false);
  const active = sortKey === colKey;
  const labels = SORT_LABELS[sortType];

  const pick = (dir: TableSortDir) => {
    setOpen(false);
    if (active && sortDir === dir) onSortChange('', 'asc');
    else onSortChange(colKey, dir);
  };

  return (
    <Popover
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-start"
      trigger={
        <Button
          iconOnly
          variant="ghost"
          className={cx('pxl-datatable__sort-btn', active && 'pxl-datatable__sort-btn--active')}
          aria-label="Sort column"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <ChevronsUpDown size={16} aria-hidden="true" />
        </Button>
      }
    >
      <PopoverListItem isActive={active && sortDir === 'asc'} onClick={() => pick('asc')}>
        <span className="pxl-sort-option__icon" aria-hidden="true">
          <ArrowUp size={16} />
        </span>
        {labels.asc}
      </PopoverListItem>
      <PopoverListItem isActive={active && sortDir === 'desc'} onClick={() => pick('desc')}>
        <span className="pxl-sort-option__icon" aria-hidden="true">
          <ArrowDown size={16} />
        </span>
        {labels.desc}
      </PopoverListItem>
    </Popover>
  );
}

export interface TableSortHeaderProps {
  children: ReactNode;
  /** Sort affordance (a `TableSortMenu`), shown after the label. */
  sort?: ReactNode;
}

/** A header-cell label paired with its `TableSortMenu`, laid out on one row with
 *  the sort icon reserving its box so revealing it shifts nothing. */
export function TableSortHeader({ children, sort }: TableSortHeaderProps) {
  return (
    <span className="pxl-datatable__sort-head">
      {children}
      {sort}
    </span>
  );
}

export interface TableSkeletonColumn {
  align?: TableAlign;
  /** Skeleton width in this column; defaults to '60%'. */
  width?: string;
  /** A two-line cell (name over email): two lines, so the row pads like the loaded one. */
  twoLine?: boolean;
  /** A 36px avatar before the lines (a person or an app). */
  avatar?: boolean;
  /** Extra class on the cell, e.g. the column's width class. */
  className?: string;
}

export interface TableSkeletonProps {
  /** Columns — a count (uniform) or per-column align/width. */
  columns: number | TableSkeletonColumn[];
  /** Row count, capped at 3 (rule/skeleton-table-3-rows). Default 3. */
  rows?: number;
}

/**
 * Loading body for a table: exactly three rows of static skeleton cells
 * (rule/skeleton-table-3-rows). Drop it in place of `TableBody` while loading —
 * the `TableHead` stays so column widths don't jump when real rows arrive.
 */
export function TableSkeleton({ columns, rows = 3 }: TableSkeletonProps) {
  const cols: TableSkeletonColumn[] =
    typeof columns === 'number' ? Array.from({ length: columns }, () => ({})) : columns;
  const count = Math.min(rows, 3);
  return (
    <TableBody>
      {Array.from({ length: count }, (_, r) => (
        <TableRow key={r} aria-hidden="true">
          {cols.map((c, i) => (
            <TableCell key={i} align={c.align} className={c.className}>
              {c.twoLine || c.avatar ? (
                <div className="pxl-datatable__skeleton-stack">
                  {c.avatar && <Skeleton width="36px" height="36px" borderRadius="50%" />}
                  <div className="pxl-datatable__skeleton-lines">
                    <div className="pxl-datatable__skeleton-line">
                      <Skeleton width={c.width ?? '60%'} height={12} />
                    </div>
                    {c.twoLine && (
                      <div className="pxl-datatable__skeleton-line pxl-datatable__sub">
                        <Skeleton width="80%" height={10} />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <Skeleton width={c.width ?? '60%'} height={12} />
              )}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  );
}

export interface TableBulkBarProps {
  /** Right-pinned hint (e.g. "Press Esc to clear"). */
  hint?: ReactNode;
  /** Left cluster: select-all checkbox, "{n} selected" count, bulk-action menu. */
  children?: ReactNode;
}

/**
 * The bulk-action bar that replaces the column labels while a selection is live.
 * Render it inside a full-width header cell:
 * `<TableHeaderCell colSpan={n}><TableBulkBar …/></TableHeaderCell>`. The 28px
 * header height is unchanged — use a `size="sm"` Button for the actions menu so
 * it fits the row. Wrap the count in `pxl-datatable__bulkbar-count`.
 */
export function TableBulkBar({ hint, children }: TableBulkBarProps) {
  return (
    <div className="pxl-datatable__bulkbar">
      {children}
      {hint != null && <span className="pxl-datatable__bulkbar-hint">{hint}</span>}
    </div>
  );
}
