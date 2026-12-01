import { type ReactNode } from 'react';

export interface HeaderListProps {
  /** The section heading (H2). */
  title: ReactNode;
  /** Supporting line under the title (14px / regular / secondary). */
  description?: ReactNode;
  /** Inline element beside the title — e.g. a "Coming soon" Badge. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Pattern: a **Header list** — an H2 section title with an optional description
 * directly beneath it (no gap between the two), used to head a block of content.
 *
 * The header and its content sit 12px apart; that gap is owned by the container
 * that stacks them, not by this component.
 */
export function HeaderList({ title, description, actions, className }: HeaderListProps) {
  return (
    <div className={['pxl-header-list', className].filter(Boolean).join(' ')}>
      <div className="pxl-header-list__row">
        <h2 className="pxl-header-list__title">{title}</h2>
        {actions}
      </div>
      {description ? <p className="pxl-header-list__desc">{description}</p> : null}
    </div>
  );
}
