import { type ReactNode } from 'react';
import { ContentList } from '../ContentList';
import { Text } from '../Text';

/*
 * Detail page body (docs/patterns/details-page-format.md § C, master data):
 * regions 32px apart, each an h2 section; record fields as horizontal
 * label/value rows (ContentList horizontal), empty value → "—".
 */

/** The detail page body: regions stacked 32px apart. */
export function DetailBody({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--mp-spacing-8)' }}>
      {children}
    </div>
  );
}

/** One titled region of a detail page; `actions` sit at the right of the heading. */
export function DetailSection({
  title,
  actions,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    // 12px between the section title and its content (app-wide rule).
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--mp-spacing-3)' }}>
      {title || actions ? (
        <div
          className="pxl-detail-section__head"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--mp-spacing-4)',
          }}
        >
          {title ? (
            <Text as="h2" size="h2" weight="semiBold">
              {title}
            </Text>
          ) : (
            <span />
          )}
          {actions ? <div className="pxl-detail-section__actions">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export interface InfoRow {
  label: ReactNode;
  value: ReactNode;
  hidden?: boolean;
}

/** Label/value rows, 6px above and below each (no extra gap); null, undefined and "" read "—". */
export function InfoList({ rows }: { rows: InfoRow[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {rows
        .filter((r) => !r.hidden)
        .map((r, i) => (
          <ContentList key={i} label={r.label} horizontal>
            {r.value === null || r.value === undefined || r.value === '' ? '—' : r.value}
          </ContentList>
        ))}
    </div>
  );
}
