'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CHART_SERIES_PALETTE } from './Chart';
import { niceScale } from './chartScale';

export interface LineChartSeries {
  /** Shown in the legend and the tooltip. */
  name: string;
  /** One value per label, in label order. */
  values: number[];
  /** Override the token palette (`CHART_SERIES_PALETTE`, by series position). */
  color?: string;
}

export interface LineChartProps {
  title?: ReactNode;
  /** The x axis, one per point (e.g. dates). */
  labels: string[];
  series: LineChartSeries[];
  height?: number;
  /** Formats an axis tick and a tooltip value. Defaults to a grouped integer. */
  formatValue?: (value: number) => string;
  /** The chart's accessible name. Defaults to the title when it is a string. */
  ariaLabel?: string;
}

/** Drawing width until the plot is measured (and in tests, which have no layout). */
const FALLBACK_W = 640;
const PAD = { top: 12, right: 12, bottom: 28, left: 44 };
/** Average width of an 11px tick-label character, for sizing the left gutter. */
const TICK_CHAR_W = 6.5;
const TICKS = 4;

function defaultFormat(value: number): string {
  return Math.round(value).toLocaleString('id-ID');
}

/**
 * A time series in the Pixel `MpChart` chrome (title, legend and the hover
 * tooltip of `Chart`), drawn as plain SVG: one 2px line per series on a
 * recessive grid, a crosshair with a marker per series on hover, and arrow
 * keys to walk the points when the chart has focus.
 *
 * Series colours come from Pixel's categorical chart tokens in fixed order, so
 * a series keeps its colour when another is added. A single series gets no
 * legend: the title names it.
 */
export function LineChart({
  title,
  labels,
  series,
  height = 200,
  formatValue = defaultFormat,
  ariaLabel,
}: LineChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const tooltipId = useId();
  // The SVG is drawn at the plot's real width, one unit per CSS pixel, so the
  // tick labels keep their 11px size instead of scaling with a wide card.
  const plotRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(FALLBACK_W);
  useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (width > 0) setW(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const count = labels.length;
  const colors = series.map(
    (s, i) => s.color ?? CHART_SERIES_PALETTE[i % CHART_SERIES_PALETTE.length],
  );
  const values = series.flatMap((s) => s.values);
  const scale = niceScale(
    Math.max(0, ...values),
    TICKS,
    values.every((v) => Number.isInteger(v)),
  );
  const max = scale.max;
  // The left gutter fits the widest tick label ("Rp300.000" is wider than the
  // 44px default), so labels are never cut off at the card's edge.
  const widestTick = Math.max(
    ...Array.from({ length: scale.count + 1 }, (_, t) => formatValue(scale.step * t).length),
  );
  const left = Math.max(PAD.left, Math.ceil(widestTick * TICK_CHAR_W) + 12);
  const innerW = W - left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const x = (i: number) => left + (count <= 1 ? innerW / 2 : (i / (count - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  // At most ~6 x labels, always the first and the last.
  const every = Math.max(1, Math.ceil(count / 6));
  const shownLabel = (i: number) => i === 0 || i === count - 1 || i % every === 0;

  const pick = (clientX: number, rect: DOMRect) => {
    if (count === 0) return;
    const ratio = (clientX - rect.left) / rect.width;
    const svgX = ratio * W;
    const i = count <= 1 ? 0 : Math.round(((svgX - left) / innerW) * (count - 1));
    setActive(Math.min(count - 1, Math.max(0, i)));
  };

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (count === 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const step = e.key === 'ArrowRight' ? 1 : -1;
      setActive((cur) => Math.min(count - 1, Math.max(0, (cur ?? (step > 0 ? -1 : count)) + step)));
    } else if (e.key === 'Escape') {
      setActive(null);
    }
  };

  const name = ariaLabel ?? (typeof title === 'string' ? title : 'Line chart');
  const tooltipLeft = active === null ? 0 : (x(active) / W) * 100;

  return (
    <div className="pxl-chart pxl-line-chart">
      {title && (
        <div className="pxl-chart__header">
          <span className="pxl-chart__title">{title}</span>
        </div>
      )}
      <div className="pxl-chart__container pxl-line-chart__plot" ref={plotRef}>
        <svg
          className="pxl-line-chart__svg"
          viewBox={`0 0 ${W} ${height}`}
          height={height}
          role="img"
          aria-label={name}
          aria-describedby={active !== null ? tooltipId : undefined}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onMouseMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onMouseLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
        >
          {Array.from({ length: scale.count + 1 }, (_, t) => {
            const v = scale.step * t;
            return (
              <g key={t}>
                <line
                  x1={left}
                  x2={W - PAD.right}
                  y1={y(v)}
                  y2={y(v)}
                  stroke="var(--pxl-border-default-subtle)"
                  strokeWidth={1}
                />
                <text
                  x={left - 8}
                  y={y(v)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="pxl-line-chart__tick"
                >
                  {formatValue(v)}
                </text>
              </g>
            );
          })}
          {labels.map((label, i) =>
            shownLabel(i) ? (
              <text
                key={`${label}-${i}`}
                x={x(i)}
                y={height - 8}
                textAnchor={i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle'}
                className="pxl-line-chart__tick"
              >
                {label}
              </text>
            ) : null,
          )}
          {active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={PAD.top}
              y2={PAD.top + innerH}
              stroke="var(--pxl-border-bold)"
              strokeWidth={1}
            />
          )}
          {series.map((s, si) => (
            <polyline
              key={s.name}
              points={s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}
              fill="none"
              stroke={colors[si]}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {active !== null &&
            series.map((s, si) =>
              s.values[active] === undefined ? null : (
                <circle
                  key={s.name}
                  cx={x(active)}
                  cy={y(s.values[active])}
                  r={4}
                  fill={colors[si]}
                  stroke="var(--mp-colors-background-stage)"
                  strokeWidth={2}
                />
              ),
            )}
        </svg>
        {active !== null && (
          <div
            className="pxl-chart__tooltip pxl-line-chart__tooltip"
            id={tooltipId}
            role="status"
            style={{ left: `${tooltipLeft}%` }}
            data-flip={tooltipLeft > 60 ? 'left' : undefined}
          >
            <div className="pxl-chart__tooltip-wrapper">
              <div className="pxl-chart__tooltip-row">
                <span className="pxl-chart__title">{labels[active]}</span>
              </div>
              {series.map((s, si) => (
                <div key={s.name} className="pxl-chart__tooltip-row">
                  <div className="pxl-chart__tooltip-item">
                    <span className="pxl-chart__tooltip-box" style={{ background: colors[si] }} />
                    <span>{s.name}</span>
                  </div>
                  <span>{formatValue(s.values[active] ?? 0)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {series.length > 1 && (
        <div className="pxl-chart__legend">
          {series.map((s, si) => (
            <div key={s.name} className="pxl-chart__legend-item">
              <span className="pxl-chart__legend-box" style={{ background: colors[si] }} />
              <span>{s.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
