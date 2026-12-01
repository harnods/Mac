'use client';

import { useState, type ReactNode } from 'react';

export interface ChartDatum {
  label: string;
  value: number;
  /**
   * Optional series colour. Omit it to fall back to the token palette
   * (`CHART_SERIES_PALETTE`) picked by the datum's position, so callers do
   * not have to hand-roll hex codes. Pass a value (a token var or literal)
   * to override that default for this datum.
   */
  color?: string;
}

export interface ChartProps {
  title?: ReactNode;
  data: ChartDatum[];
  height?: number;
}

/**
 * Default series palette, sourced from Pixel's purpose-built categorical
 * chart tokens (`chart.catNN.bold`, defined in the generated Pixel layer).
 * These are the tokens Pixel intends for distinguishing chart series, so
 * they stay correct across brand themes and colour modes. Used, cycling by
 * index, whenever a datum omits its own `color`.
 */
export const CHART_SERIES_PALETTE = [
  'var(--mp-colors-chart-cat01-bold)',
  'var(--mp-colors-chart-cat02-bold)',
  'var(--mp-colors-chart-cat03-bold)',
  'var(--mp-colors-chart-cat04-bold)',
  'var(--mp-colors-chart-cat05-bold)',
  'var(--mp-colors-chart-cat06-bold)',
  'var(--mp-colors-chart-cat07-bold)',
  'var(--mp-colors-chart-cat08-bold)',
] as const;

/** Resolve a datum's colour: its own `color`, else the palette by position. */
function seriesColor(datum: ChartDatum, index: number): string {
  return datum.color ?? CHART_SERIES_PALETTE[index % CHART_SERIES_PALETTE.length];
}

/**
 * React port of Pixel 3's `MpChart` chrome - header, legend, and tooltip
 * (`@mekari/pixel3-theme/src/recipes/chart.ts`, `_nextTheme` branch). The
 * recipe only styles that chrome, not chart rendering itself (that's a
 * separate canvas/SVG charting engine in the real library, out of scope -
 * a genuinely different category of work than porting styled UI
 * primitives). This wraps that chrome around one scoped chart type: a
 * simple SVG bar chart, not the full multi-type charting system.
 */
export function Chart({ title, data, height = 200 }: ChartProps) {
  const [hovered, setHovered] = useState<{ label: string; value: number; color: string } | null>(
    null,
  );
  const max = Math.max(...data.map((d) => d.value), 1);
  const barWidth = 100 / data.length;

  return (
    <div className="pxl-chart">
      {title && (
        <div className="pxl-chart__header">
          <span className="pxl-chart__title">{title}</span>
        </div>
      )}
      <div className="pxl-chart__container" style={{ height }}>
        <div className="pxl-chart__bars">
          {data.map((d, i) => {
            const color = seriesColor(d, i);
            return (
              <div key={d.label} className="pxl-chart__bar-track" style={{ width: `${barWidth}%` }}>
                <div
                  className="pxl-chart__bar"
                  style={{ height: `${(d.value / max) * 90}%`, background: color }}
                  onMouseEnter={() => setHovered({ label: d.label, value: d.value, color })}
                  onMouseLeave={() => setHovered(null)}
                />
              </div>
            );
          })}
        </div>
        {hovered && (
          <div className="pxl-chart__tooltip">
            <div className="pxl-chart__tooltip-wrapper">
              <div className="pxl-chart__tooltip-row">
                <div className="pxl-chart__tooltip-item">
                  <span className="pxl-chart__tooltip-box" style={{ background: hovered.color }} />
                  <span>{hovered.label}</span>
                </div>
                <span>{hovered.value}</span>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="pxl-chart__legend">
        {data.map((d, i) => (
          <div key={d.label} className="pxl-chart__legend-item">
            <span className="pxl-chart__legend-box" style={{ background: seriesColor(d, i) }} />
            <span>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
