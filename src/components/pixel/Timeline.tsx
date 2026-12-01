import { type ReactNode } from 'react';

export interface TimelineItemData {
  value: string;
  icon?: ReactNode;
  content: ReactNode;
  caption?: ReactNode;
}

export interface TimelineProps {
  items: TimelineItemData[];
  className?: string;
}

/**
 * React port of Pixel 3's `MpTimeline`/`MpTimelineItem`/`MpTimelineSeparator`/
 * `MpTimelineContent`/`MpTimelineCaption`
 * (`@mekari/pixel3-theme/src/recipes/timeline.ts`, `_nextTheme` branch).
 * The real recipe also ships `MpTimelineDocument`/`MpTimelineLog`/
 * `MpTimelineAccordion` variants for specific content shapes (a file
 * attachment row, a collapsible log list, an accordion step) — not ported,
 * same trimming rationale as `Badge`'s collapsed variants; `content` here
 * covers all of those as plain children.
 */
export function Timeline({ items, className }: TimelineProps) {
  return (
    <div className={['pxl-timeline', className].filter(Boolean).join(' ')}>
      {items.map((item, index) => (
        <div key={item.value} className="pxl-timeline__item">
          <div className="pxl-timeline__separator">
            <div
              className="pxl-timeline__connector pxl-timeline__connector--top"
              data-position={index === 0 ? 'first' : undefined}
            />
            {item.icon && <div className="pxl-timeline__icon">{item.icon}</div>}
            <div
              className="pxl-timeline__connector pxl-timeline__connector--bottom"
              data-position={index === items.length - 1 ? 'last' : undefined}
            />
          </div>
          <div className="pxl-timeline__body">
            <div className="pxl-timeline__content">{item.content}</div>
            {item.caption && <div className="pxl-timeline__caption">{item.caption}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
