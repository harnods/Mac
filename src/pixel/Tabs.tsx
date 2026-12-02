'use client';

import { type ReactNode } from 'react';

export interface TabItem {
  value: string;
  label: ReactNode;
  isDisabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  hasBorder?: boolean;
  /** Spread the tabs evenly across the full width (e.g. a strip of days). */
  isFitted?: boolean;
  className?: string;
}

/**
 * React port of Pixel 3's `MpTabList`/`MpTab`/`MpTabSelectedBorder`
 * (`@mekari/pixel3-theme/src/recipes/tabs.ts`, `_nextTheme` branch). The
 * real recipe supports a `variantColor` per tab (blue/green/orange/red/gray)
 * but only `blue` has an Enterprise (`_nextTheme`) override — the others
 * fall through to legacy colors that don't exist in Enterprise at all — so
 * this port only implements the one Enterprise-real selected treatment.
 * `Tabs` renders the tab bar only; panel content is the caller's own.
 */
export function Tabs({ items, value, onChange, hasBorder = true, isFitted = false, className }: TabsProps) {
  return (
    <div className={['pxl-tabs', className].filter(Boolean).join(' ')} data-border={hasBorder} data-fitted={isFitted}>
      <div className="pxl-tabs__list" role="tablist">
        {items.map((item) => {
          const isSelected = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              className="pxl-tab"
              aria-selected={isSelected}
              disabled={item.isDisabled}
              onClick={() => onChange(item.value)}
            >
              {item.label}
              <span className="pxl-tab__border" data-selected={isSelected} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
