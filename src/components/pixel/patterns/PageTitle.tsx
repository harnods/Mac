'use client';

import { type ReactNode, Fragment } from 'react';

export interface Breadcrumb {
  label: string;
  onClick?: () => void;
}

export interface PageTitleProps {
  title: string;
  /** Child-page variant: a breadcrumb trail rendered above the H1. The last
   *  entry is the current page and is not a link — unless it carries an
   *  `onClick`, so a single parent crumb (e.g. "MCP connectors") stays
   *  clickable while the H1 below is the current entity. */
  breadcrumb?: Breadcrumb[];
  /** Inline element beside the H1 — e.g. a status Badge. */
  titleAdornment?: ReactNode;
  /** Leading element before the H1 — e.g. an agent avatar. */
  leading?: ReactNode;
  /** Optional supporting line under the title (parent variant). */
  description?: ReactNode;
  /** Right-aligned actions — 0, 1 (primary), 2 (secondary + primary), or
   *  primary + ghost icon. Compose with Button / ButtonGroup. */
  actions?: ReactNode;
}

/**
 * Pattern: the **Page title** bar at the top of the content area (72px,
 * neutral-subtle, H1 24px). Two variants:
 *   • Parent — just the H1, with optional right-aligned actions.
 *   • Child  — a breadcrumb trail above the H1.
 */
export function PageTitle({
  title,
  breadcrumb,
  titleAdornment,
  leading,
  description,
  actions,
}: PageTitleProps) {
  return (
    <div className={`pxl-pagetitle${breadcrumb ? ' pxl-pagetitle--child' : ''}`}>
      <div className="pxl-pagetitle__main">
        {breadcrumb && breadcrumb.length > 0 ? (
          <nav className="pxl-pagetitle__breadcrumb" aria-label="Breadcrumb">
            {breadcrumb.map((c, i) => {
              const last = i === breadcrumb.length - 1;
              // The last crumb is the current page unless it can navigate.
              const asLink = !last || Boolean(c.onClick);
              return (
                <Fragment key={i}>
                  {asLink ? (
                    <button type="button" className="pxl-pagetitle__crumb" onClick={c.onClick}>
                      {c.label}
                    </button>
                  ) : (
                    <span
                      className="pxl-pagetitle__crumb pxl-pagetitle__crumb--current"
                      aria-current="page"
                    >
                      {c.label}
                    </span>
                  )}
                  {!last ? (
                    <span className="pxl-pagetitle__crumb-sep" aria-hidden="true">
                      /
                    </span>
                  ) : null}
                </Fragment>
              );
            })}
          </nav>
        ) : null}
        <div className="pxl-pagetitle__title-row">
          {leading ? <span className="pxl-pagetitle__leading">{leading}</span> : null}
          <h1 className="pxl-pagetitle__heading">{title}</h1>
          {titleAdornment ? (
            <span className="pxl-pagetitle__adornment">{titleAdornment}</span>
          ) : null}
        </div>
        {description ? <p className="pxl-pagetitle__desc">{description}</p> : null}
      </div>
      {actions ? <div className="pxl-pagetitle__actions">{actions}</div> : null}
    </div>
  );
}
