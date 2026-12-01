'use client';

import { type ReactNode } from 'react';

export interface SegmentedControlOption {
  value: string;
  /** Omit for an icon-only segment (pair with `ariaLabel` for accessibility). */
  label?: ReactNode;
  /** Accessible name — used when the segment is icon-only (no visible label). */
  ariaLabel?: string;
  icon?: ReactNode;
  /**
   * The icon shown when this segment is selected — a Pixel icon's FILL variant.
   * Falls back to `icon`. Either way, the selected icon is tinted green
   * (`icon.selected`) via CSS.
   */
  iconSelected?: ReactNode;
  isDisabled?: boolean;
}

export interface SegmentedControlProps {
  name: string;
  options: SegmentedControlOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  /** Accessible name for the radiogroup — use when a visible label sits outside
   *  the control (e.g. a FormControl label), so the group is still nameable. */
  ariaLabel?: string;
}

/**
 * React port of Pixel 3's `MpSegmentedControl`
 * (`@mekari/pixel3-theme/src/recipes/segmented-control.ts`, `_nextTheme`
 * branch). Same real-hidden-radio-input pattern as `Radio`/`Toggle` — each
 * option is a labeled radio, styled via sibling selectors in
 * `pixel-library.css`.
 */
export function SegmentedControl({
  name,
  options,
  value,
  onChange,
  className,
  ariaLabel,
}: SegmentedControlProps) {
  return (
    <div
      className={['pxl-segmented', className].filter(Boolean).join(' ')}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const isSelected = value === option.value;
        const isIconOnly = option.label == null && option.icon != null;
        const icon = isSelected ? (option.iconSelected ?? option.icon) : option.icon;
        return (
          <label key={option.value} className="pxl-segmented__item">
            <input
              type="radio"
              className="pxl-shared__hidden"
              name={name}
              value={option.value}
              checked={isSelected}
              disabled={option.isDisabled}
              onChange={() => onChange(option.value)}
              aria-label={isIconOnly ? (option.ariaLabel ?? option.value) : undefined}
            />
            <span
              className={[
                'pxl-segmented__control',
                isIconOnly && 'pxl-segmented__control--icon-only',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {icon && <span className="pxl-segmented__icon">{icon}</span>}
              {option.label != null && <span className="pxl-segmented__label">{option.label}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
