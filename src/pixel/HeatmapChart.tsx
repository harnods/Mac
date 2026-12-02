'use client';

import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { HEATMAP_LEVELS, heatmapLevel } from './chartScale';

export interface HeatmapCell {
  /** Index into `rows`. */
  row: number;
  /** Index into `columns`. */
  column: number;
  value: number;
}

export interface HeatmapChartProps {
  title?: ReactNode;
  /** Row labels, top to bottom (e.g. Mon … Sun). */
  rows: string[];
  /** Column labels, left to right (e.g. 00 … 23). */
  columns: string[];
  /** Sparse: a cell not listed is 0. */
  cells: HeatmapCell[];
  /** What a value counts, for the tooltip and the cell's accessible name ("people"). */
  unit?: string;
  /** Show every nth column label (all by default). */
  columnLabelEvery?: number;
  /** The ramp's one hue. Defaults to Pixel's first categorical chart token. */
  color?: string;
  /** Formats a value in the tooltip and the legend. */
  formatValue?: (value: number) => string;
  /** The grid's accessible name. Defaults to the title when it is a string. */
  ariaLabel?: string;
}

/** A step's fill: the one chart hue mixed into the stage, light to dark. */
function levelFill(level: number, color: string): string {
  if (level === 0) return 'var(--mp-colors-background-neutral-subtle)';
  const pct = Math.round((level / HEATMAP_LEVELS) * 100);
  return `color-mix(in srgb, ${color} ${pct}%, var(--mp-colors-background-stage))`;
}

function defaultFormat(value: number): string {
  return Math.round(value).toLocaleString('id-ID');
}

/**
 * Rows × columns of intensity — weekday × hour of day, say — in the Pixel
 * `MpChart` chrome. One hue, light to dark, from a single chart token (a
 * sequential ramp, never a rainbow), with a min…max legend below.
 *
 * Accessible as a table: every cell is a `cell` whose name says its row,
 * column and value. Hover shows the same as a tooltip; with focus on the grid,
 * the arrow keys walk the cells and the tooltip follows.
 */
export function HeatmapChart({
  title,
  rows,
  columns,
  cells,
  unit = '',
  columnLabelEvery = 1,
  color = 'var(--mp-colors-chart-cat01-bold)',
  formatValue = defaultFormat,
  ariaLabel,
}: HeatmapChartProps) {
  const baseId = useId();
  const [active, setActive] = useState<{ row: number; column: number } | null>(null);
  const values = new Map<string, number>();
  for (const c of cells)
    values.set(`${c.row}:${c.column}`, (values.get(`${c.row}:${c.column}`) ?? 0) + c.value);
  const valueAt = (row: number, column: number) => values.get(`${row}:${column}`) ?? 0;
  const max = Math.max(0, ...values.values());
  const min = values.size === rows.length * columns.length ? Math.min(...values.values()) : 0;
  const unitText = unit ? ` ${unit}` : '';
  const describe = (row: number, column: number) =>
    `${rows[row]} ${columns[column]}: ${formatValue(valueAt(row, column))}${unitText}`;
  const cellId = (row: number, column: number) => `${baseId}-${row}-${column}`;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    if (e.key === 'Escape') {
      setActive(null);
      return;
    }
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    setActive((cur) => {
      const from = cur ?? { row: 0, column: 0 };
      if (!cur) return from;
      return {
        row: Math.min(rows.length - 1, Math.max(0, from.row + move[0])),
        column: Math.min(columns.length - 1, Math.max(0, from.column + move[1])),
      };
    });
  };

  const name = ariaLabel ?? (typeof title === 'string' ? title : 'Heatmap');
  const gridStyle = { gridTemplateColumns: `auto repeat(${columns.length}, minmax(0, 1fr))` };

  return (
    <div className="pxl-chart pxl-heatmap">
      {title && (
        <div className="pxl-chart__header">
          <span className="pxl-chart__title">{title}</span>
        </div>
      )}
      <div className="pxl-chart__container pxl-heatmap__plot">
        <div
          className="pxl-heatmap__grid"
          role="table"
          aria-label={name}
          aria-activedescendant={active ? cellId(active.row, active.column) : undefined}
          tabIndex={0}
          style={gridStyle}
          onKeyDown={onKeyDown}
          onMouseLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
        >
          <div role="row" className="pxl-heatmap__row">
            <span role="columnheader" className="pxl-heatmap__corner" />
            {columns.map((c, ci) => (
              <span
                key={c}
                role="columnheader"
                aria-label={c}
                className="pxl-heatmap__label pxl-heatmap__label--column"
              >
                {ci % columnLabelEvery === 0 ? c : ''}
              </span>
            ))}
          </div>
          {rows.map((r, ri) => (
            <div key={r} role="row" className="pxl-heatmap__row">
              <span role="rowheader" className="pxl-heatmap__label">
                {r}
              </span>
              {columns.map((c, ci) => {
                const isActive = active?.row === ri && active.column === ci;
                return (
                  <span
                    key={c}
                    id={cellId(ri, ci)}
                    role="cell"
                    aria-label={describe(ri, ci)}
                    className={`pxl-heatmap__cell${isActive ? ' is-active' : ''}`}
                    style={{ background: levelFill(heatmapLevel(valueAt(ri, ci), max), color) }}
                    onMouseEnter={() => setActive({ row: ri, column: ci })}
                  />
                );
              })}
            </div>
          ))}
        </div>
        {active && (
          <div className="pxl-chart__tooltip pxl-heatmap__tooltip" role="status">
            <div className="pxl-chart__tooltip-wrapper">
              <div className="pxl-chart__tooltip-row">
                <span>
                  {rows[active.row]} {columns[active.column]}
                </span>
                <span>
                  {formatValue(valueAt(active.row, active.column))}
                  {unitText}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="pxl-chart__legend pxl-heatmap__legend" aria-hidden="true">
        <span>{formatValue(min)}</span>
        {Array.from({ length: HEATMAP_LEVELS + 1 }, (_, level) => (
          <span
            key={level}
            className="pxl-chart__legend-box"
            style={{ background: levelFill(level, color) }}
          />
        ))}
        <span>
          {formatValue(max)}
          {unitText}
        </span>
      </div>
    </div>
  );
}
