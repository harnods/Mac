'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from './icons';

export interface AccordionItem {
  value: string;
  title: ReactNode;
  description?: ReactNode;
  content: ReactNode;
  isDisabled?: boolean;
  /** Controls beside the trigger (an options menu), outside its button: never nested in it. */
  actions?: ReactNode;
}

export interface AccordionProps {
  items: AccordionItem[];
  allowMultiple?: boolean;
  defaultOpenValues?: string[];
  /**
   * Controlled open state. Pass it with `onOpenChange` when the parent needs to
   * know (or set) which items are open; omit both to let the accordion own it.
   */
  openValues?: string[];
  onOpenChange?: (openValues: string[]) => void;
  /**
   * Where the chevron sits relative to the title. Ours defaults to `start`
   * (owner, 2026-12-07: the chevron always goes on the left): in front of the
   * title, rotating right→down as the panel opens. `end` is Pixel's own
   * default, the chevron trailing on the right.
   */
  iconPosition?: 'start' | 'end';
  /**
   * Wrap each item's trigger in a heading of this level (the WAI-ARIA
   * accordion pattern: `<h3><button aria-expanded>…</button></h3>`), so the
   * titles sit in the page's heading outline. A heading may not go *inside*
   * the button, which is why this is a prop and not a `title` element.
   * Omitted = no heading, as before.
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

/**
 * React port of Pixel 3's `MpAccordionItem`/`MpAccordionHeader`/`MpAccordionPanel`
 * (`@mekari/pixel3-theme/src/recipes/accordion.ts`, `_nextTheme` branch). The
 * real component exposes `iconPosition`; `end` is its default and `start` is the
 * leading-chevron variant.
 */
export function Accordion({
  items,
  allowMultiple = false,
  defaultOpenValues = [],
  openValues: controlledOpenValues,
  onOpenChange,
  iconPosition = 'start',
  className,
  headingLevel,
}: AccordionProps) {
  const [ownOpenValues, setOwnOpenValues] = useState<string[]>(defaultOpenValues);
  const openValues = controlledOpenValues ?? ownOpenValues;

  function toggle(value: string) {
    const isOpen = openValues.includes(value);
    const next = allowMultiple
      ? isOpen
        ? openValues.filter((v) => v !== value)
        : [...openValues, value]
      : isOpen
        ? []
        : [value];
    if (controlledOpenValues === undefined) setOwnOpenValues(next);
    onOpenChange?.(next);
  }

  return (
    <ul
      className={['pxl-accordion', className].filter(Boolean).join(' ')}
      data-icon-position={iconPosition}
    >
      {items.map((item) => {
        const isOpen = openValues.includes(item.value);
        const chevron = (
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="pxl-accordion__chevron"
            data-open={isOpen}
          />
        );
        return (
          <li key={item.value} className="pxl-accordion__item">
            <div className="pxl-accordion__header">
              {(() => {
                const trigger = (
                  <button
                    type="button"
                    className="pxl-accordion__header-title"
                    aria-expanded={isOpen}
                    disabled={item.isDisabled}
                    onClick={() => toggle(item.value)}
                  >
                    {iconPosition === 'start' && chevron}
                    <span className="pxl-accordion__header-label">{item.title}</span>
                    {iconPosition === 'end' && chevron}
                  </button>
                );
                if (!headingLevel) return trigger;
                const Heading = `h${headingLevel}` as const;
                return <Heading className="pxl-accordion__heading">{trigger}</Heading>;
              })()}
              {item.actions && <div className="pxl-accordion__header-actions">{item.actions}</div>}
              {item.description && (
                <div className="pxl-accordion__header-description">{item.description}</div>
              )}
            </div>
            {isOpen && <div className="pxl-accordion__panel">{item.content}</div>}
          </li>
        );
      })}
    </ul>
  );
}
