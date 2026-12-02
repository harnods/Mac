'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Input } from './Input';
import { Popover } from './Popover';
import { Calendar, ChevronLeft, ChevronRight } from './icons';

export interface DatePickerProps {
  /** The date as YYYY-MM-DD, or '' for none. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  /** Earliest / latest pickable date (YYYY-MM-DD). */
  min?: string;
  max?: string;
  placeholder?: string;
  /** A label inside the field, before the date (e.g. "From"). */
  prefix?: ReactNode;
  isInvalid?: boolean;
  isDisabled?: boolean;
  isFullWidth?: boolean;
  'aria-label'?: string;
}

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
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
/** DD/MM/YYYY, as Pixel's MpDatePicker shows it in the app. */
function display(iso: string) {
  const p = parse(iso);
  return p ? `${pad(p.d)}/${pad(p.m + 1)}/${p.y}` : '';
}

/**
 * React port of Pixel 3's `MpDatePicker` (single date;
 * `@mekari/pixel3-theme/src/recipes/date-picker.ts`, `_nextTheme` branch): a
 * read-only field showing DD/MM/YYYY with a calendar icon, opening a month
 * calendar in a popover. Days are 36px; the picked day is brand-filled, today
 * warning-filled, other months' days muted; "Today" jumps to and picks today.
 * Range, week, month/year and time pickers aren't ported.
 */
export function DatePicker({
  value,
  onChange,
  id,
  min,
  max,
  placeholder = 'DD/MM/YYYY',
  prefix,
  isInvalid = false,
  isDisabled = false,
  isFullWidth = true,
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const [isOpen, setOpen] = useState(false);
  const today = todayIso();
  const base = parse(value) ?? parse(today)!;
  const [view, setView] = useState({ y: base.y, m: base.m });

  function open() {
    if (isDisabled) return;
    const p = parse(value) ?? parse(today)!;
    setView({ y: p.y, m: p.m });
    setOpen(true);
  }
  function pick(iso: string) {
    onChange(iso);
    setOpen(false);
  }
  const outOfRange = (iso: string) => (!!min && iso < min) || (!!max && iso > max);
  function shiftMonth(delta: number) {
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  // Six weeks starting on the Sunday on/before the 1st.
  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const start = new Date(view.y, view.m, 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return { iso: toIso(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), inMonth: d.getMonth() === view.m };
    });
  }, [view]);

  return (
    <div className="pxl-datepicker" data-full-width={isFullWidth}>
      <Popover
        isOpen={isOpen}
        onClose={() => setOpen(false)}
        minWidth={280}
        trigger={
          <Input
            id={id}
            aria-label={ariaLabel}
            readOnly
            value={display(value)}
            placeholder={placeholder}
            prefix={prefix}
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
            style={{ cursor: isDisabled ? undefined : 'pointer' }}
          />
        }
      >
        <div className="pxl-datepicker__panel" role="dialog" aria-label="Choose date">
          <div className="pxl-datepicker__header">
            <button type="button" className="pxl-datepicker__nav" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span className="pxl-datepicker__title">
              {MONTH[view.m]} {view.y}
            </span>
            <button type="button" className="pxl-datepicker__nav" aria-label="Next month" onClick={() => shiftMonth(1)}>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="pxl-datepicker__grid" role="grid">
            {WEEKDAY.map((w) => (
              <span key={w} className="pxl-datepicker__weekday" role="columnheader">
                {w}
              </span>
            ))}
            {cells.map((c) => {
              const disabled = outOfRange(c.iso);
              const status = c.iso === value ? 'selected' : c.iso === today ? 'today' : c.inMonth ? 'default' : 'other';
              return (
                <button
                  key={c.iso}
                  type="button"
                  role="gridcell"
                  aria-selected={c.iso === value}
                  aria-label={c.iso}
                  className="pxl-datepicker__day"
                  data-status={status}
                  disabled={disabled}
                  onClick={() => pick(c.iso)}
                >
                  {c.day}
                </button>
              );
            })}
          </div>
          <div className="pxl-datepicker__footer">
            <button
              type="button"
              className="pxl-textlink pxl-textlink--primary"
              disabled={outOfRange(today)}
              onClick={() => pick(today)}
            >
              Today
            </button>
          </div>
        </div>
      </Popover>
    </div>
  );
}
