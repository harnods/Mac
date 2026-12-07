'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Input } from './Input';
import { Popover } from './Popover';
import { Clock } from './icons';

export interface TimePickerProps {
  /** The time as HH:mm (24-hour), or '' for none. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  /** Minutes offered: every 5 by default (00, 05, … 55). */
  minuteStep?: number;
  placeholder?: string;
  prefix?: ReactNode;
  isInvalid?: boolean;
  isDisabled?: boolean;
  isFullWidth?: boolean;
  'aria-label'?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * React port of Pixel 3's `MpDatePicker` with `type="time"`
 * (`@mekari/pixel3-theme/src/recipes/date-picker.ts`: `timePanel` and
 * `timeItem`, `_nextTheme` branch): a read-only field showing HH:mm with a
 * clock icon, opening two scrolling columns (hours, minutes) of 68×36 items in
 * a popover; the picked one is brand-filled. Picking a minute closes it.
 */
export function TimePicker({
  value,
  onChange,
  id,
  minuteStep = 5,
  placeholder = 'HH:mm',
  prefix,
  isInvalid = false,
  isDisabled = false,
  isFullWidth = true,
  'aria-label': ariaLabel,
}: TimePickerProps) {
  const [isOpen, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const m = /^(\d{2}):(\d{2})/.exec(value);
  const hour = m ? Number(m[1]) : null;
  const minute = m ? Number(m[2]) : null;
  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => i * minuteStep);

  // Open on the picked time: each column scrolls its selected item to the top.
  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(() => {
      panelRef.current?.querySelectorAll<HTMLElement>('.pxl-timepicker__column').forEach((col) => {
        const sel = col.querySelector<HTMLElement>('[data-status="selected"]');
        if (sel) col.scrollTop = sel.offsetTop - col.offsetTop - 10;
      });
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen]);

  function open() {
    if (!isDisabled) setOpen(true);
  }
  const set = (h: number, min: number) => onChange(`${pad(h)}:${pad(min)}`);

  return (
    <div className="pxl-datepicker pxl-timepicker" data-full-width={isFullWidth}>
      <Popover
        isOpen={isOpen}
        onClose={() => setOpen(false)}
        trigger={
          <Input
            id={id}
            aria-label={ariaLabel}
            readOnly
            value={m ? `${m[1]}:${m[2]}` : ''}
            placeholder={placeholder}
            prefix={prefix}
            isInvalid={isInvalid}
            disabled={isDisabled}
            isFullWidth
            rightIcon={<Clock size={16} aria-hidden="true" />}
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
        <div ref={panelRef} className="pxl-timepicker__panel" role="dialog" aria-label="Choose time">
          <div className="pxl-timepicker__column" role="listbox" aria-label="Hour">
            {Array.from({ length: 24 }, (_, h) => (
              <button
                key={h}
                type="button"
                role="option"
                aria-selected={h === hour}
                className="pxl-timepicker__item"
                data-status={h === hour ? 'selected' : 'default'}
                onClick={() => set(h, minute ?? 0)}
              >
                {pad(h)}
              </button>
            ))}
          </div>
          <div className="pxl-timepicker__column" role="listbox" aria-label="Minute">
            {minutes.map((min) => (
              <button
                key={min}
                type="button"
                role="option"
                aria-selected={min === minute}
                className="pxl-timepicker__item"
                data-status={min === minute ? 'selected' : 'default'}
                onClick={() => {
                  set(hour ?? 0, min);
                  setOpen(false);
                }}
              >
                {pad(min)}
              </button>
            ))}
          </div>
        </div>
      </Popover>
    </div>
  );
}
