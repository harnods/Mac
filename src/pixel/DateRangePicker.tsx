'use client';

import { useMemo, useState } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import { Popover } from './Popover';
import { Calendar, ChevronLeft, ChevronRight } from './icons';

export type DateRange = { from: string; to: string };
export type DateRangePreset = { label: string; from: string; to: string };

export interface DateRangePickerProps {
  /** The period as YYYY-MM-DD dates. */
  value: DateRange;
  onChange: (value: DateRange) => void;
  /** Shortcuts down the left (Today, Next 7 days, This month …), worked out by the caller. */
  presets?: DateRangePreset[];
  id?: string;
  min?: string;
  max?: string;
  isInvalid?: boolean;
  isDisabled?: boolean;
  isFullWidth?: boolean;
  'aria-label'?: string;
}

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
function parse(iso: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? { y: Number(match[1]), m: Number(match[2]) - 1, d: Number(match[3]) } : null;
}
function todayIso() {
  const n = new Date();
  return toIso(n.getFullYear(), n.getMonth(), n.getDate());
}
/** "1 Dec 2026", the app's short date. */
function short(iso: string) {
  const p = parse(iso);
  return p ? `${p.d} ${MONTH_SHORT[p.m]} ${p.y}` : '';
}
function monthCells(y: number, m: number) {
  const first = new Date(y, m, 1);
  const start = new Date(y, m, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { iso: toIso(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), inMonth: d.getMonth() === m };
  });
}

/**
 * The advanced date picker for a period filter: a read-only field showing
 * "1 Dec 2026 – 7 Dec 2026", opening presets down the left and two months side
 * by side (Pixel 3's `MpDatePicker` range: `calendarPanelRange`, `dateItem`
 * selected / range / today, `_nextTheme`). Click a start and an end day (or a
 * preset), then Apply; Cancel leaves the period as it was.
 */
export function DateRangePicker({
  value,
  onChange,
  presets = [],
  id,
  min,
  max,
  isInvalid = false,
  isDisabled = false,
  isFullWidth = false,
  'aria-label': ariaLabel = 'Period',
}: DateRangePickerProps) {
  const [isOpen, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ from: string; to: string | null }>(value);
  const [hover, setHover] = useState<string | null>(null);
  const base = parse(value.from) ?? parse(todayIso())!;
  const [view, setView] = useState({ y: base.y, m: base.m });
  const today = todayIso();

  function open() {
    if (isDisabled) return;
    setDraft(value);
    const p = parse(value.from) ?? parse(today)!;
    setView({ y: p.y, m: p.m });
    setOpen(true);
  }
  function pickDay(iso: string) {
    // First click starts a new range; the second ends it (either order).
    if (!draft.from || draft.to) setDraft({ from: iso, to: null });
    else setDraft(iso < draft.from ? { from: iso, to: draft.from } : { from: draft.from, to: iso });
  }
  function apply() {
    if (!draft.to) return;
    onChange({ from: draft.from, to: draft.to });
    setOpen(false);
  }
  const shift = (delta: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const next = useMemo(() => {
    const d = new Date(view.y, view.m + 1, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  }, [view]);
  const outOfRange = (iso: string) => (!!min && iso < min) || (!!max && iso > max);
  // While picking the end, the range follows the pointer.
  const end = draft.to ?? (hover && hover >= draft.from ? hover : null);
  const activePreset = presets.find((p) => p.from === draft.from && p.to === draft.to)?.label;
  const shown = value.from === value.to ? short(value.from) : `${short(value.from)} – ${short(value.to)}`;

  const month = (y: number, m: number, side: 'left' | 'right') => (
    <div className="pxl-daterange__month">
      <div className="pxl-datepicker__header">
        {side === 'left' ? (
          <button type="button" className="pxl-datepicker__nav" aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
        ) : (
          <span style={{ width: 28 }} />
        )}
        <span className="pxl-datepicker__title">
          {MONTH[m]} {y}
        </span>
        {side === 'right' ? (
          <button type="button" className="pxl-datepicker__nav" aria-label="Next month" onClick={() => shift(1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <span style={{ width: 28 }} />
        )}
      </div>
      <div className="pxl-datepicker__grid" role="grid" onMouseLeave={() => setHover(null)}>
        {WEEKDAY.map((w) => (
          <span key={w} className="pxl-datepicker__weekday" role="columnheader">
            {w}
          </span>
        ))}
        {monthCells(y, m).map((c, i) => {
          if (!c.inMonth) return <span key={i} />;
          const edge = c.iso === draft.from || c.iso === end;
          const inside = !!end && c.iso > draft.from && c.iso < end;
          const status = edge ? 'selected' : inside ? 'range' : c.iso === today ? 'today' : 'default';
          return (
            <button
              key={c.iso}
              type="button"
              role="gridcell"
              aria-selected={edge || inside}
              aria-label={c.iso}
              className="pxl-datepicker__day"
              data-status={status}
              disabled={outOfRange(c.iso)}
              onMouseEnter={() => setHover(c.iso)}
              onClick={() => pickDay(c.iso)}
            >
              {c.day}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="pxl-datepicker" data-full-width={isFullWidth}>
      <Popover
        isOpen={isOpen}
        onClose={() => setOpen(false)}
        trigger={
          <Input
            id={id}
            aria-label={ariaLabel}
            readOnly
            value={shown}
            isInvalid={isInvalid}
            disabled={isDisabled}
            isFullWidth
            rightIcon={<Calendar size={16} aria-hidden="true" />}
            onClick={open}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                e.preventDefault();
                open();
              }
            }}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            style={{ cursor: isDisabled ? undefined : 'pointer', minWidth: 240 }}
          />
        }
      >
        <div className="pxl-daterange" role="dialog" aria-label="Choose period">
          {presets.length > 0 && (
            <div className="pxl-daterange__presets">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="pxl-daterange__preset"
                  data-active={activePreset === p.label}
                  onClick={() => {
                    setDraft({ from: p.from, to: p.to });
                    const s = parse(p.from)!;
                    setView({ y: s.y, m: s.m });
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
          <div className="pxl-daterange__body">
            <div className="pxl-daterange__months">
              {month(view.y, view.m, 'left')}
              {month(next.y, next.m, 'right')}
            </div>
            <div className="pxl-daterange__footer">
              <span className="pxl-daterange__summary">
                {draft.to ? (draft.from === draft.to ? short(draft.from) : `${short(draft.from)} – ${short(draft.to)}`) : `${short(draft.from)} – pick the end`}
              </span>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={apply} isDisabled={!draft.to}>
                Apply
              </Button>
            </div>
          </div>
        </div>
      </Popover>
    </div>
  );
}
