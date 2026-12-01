'use client';

import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useState } from 'react';

export interface SidebarNavPanelChild {
  id: string;
  label: string;
}

export interface SidebarNavPanelItem {
  id: string;
  label: string;
  /** When present, the item is an expandable accordion group. */
  children?: SidebarNavPanelChild[];
  /** A rounded avatar image (e.g. an agent's) rendered before the label. */
  avatarSrc?: string;
  /** An avatar node (e.g. an agent's CSS mascot) rendered before the label; wins over `avatarSrc`. */
  avatar?: ReactNode;
  /** Rendered at the row's right edge, e.g. an unread count. */
  trailing?: ReactNode;
}

/** A titled group of rows under the panel title (e.g. Direct messages, Channels, Agents). */
export interface SidebarNavSection {
  id: string;
  /** Empty for a plain run of rows with no title (it cannot fold). */
  title: string;
  /** Optional control at the right of the section title, like the panel's `headerAction`. */
  headerAction?: ReactNode;
  items: SidebarNavPanelItem[];
  /** Rendered under the rows: loading, an error or empty copy. */
  after?: ReactNode;
  /**
   * The title toggles the rows open and closed. Collapsed, the section keeps only the active
   * row, so the current page never disappears from the panel.
   */
  collapsible?: boolean;
}

export interface SidebarNavLevel2Props {
  /** Section title (rendered uppercase), e.g. the active level-1 item's name. */
  title: string;
  items: SidebarNavPanelItem[];
  activeId?: string;
  onSelect?: (id: string) => void;
  /**
   * Optional control rendered at the right of the title row (e.g. the CHATS
   * panel's "+" that opens an agent-picker popover). A slot rather than a fixed
   * button so the caller owns the trigger and its menu. Omit for plain panels.
   */
  headerAction?: ReactNode;
  /** Extra class on the panel root, for a per-surface width/variant (e.g. a wider CHATS panel). */
  className?: string;
  /**
   * When provided and it returns an href for a leaf id, that item renders as a
   * real `<a>` (role `link`) rather than a `<button>` - so router destinations
   * keep anchor semantics. A plain left-click still routes through `onSelect`;
   * modified clicks fall through to the browser. Accordion headers are never
   * links (they only toggle). Omit for menu-style panels that act via `onSelect`.
   */
  getHref?: (id: string) => string | undefined;
  /**
   * Titled sections under the panel title, each listing its own leaf rows (no accordion
   * groups). With sections, `items` are leaf rows above the first section (e.g. Activity).
   */
  sections?: SidebarNavSection[];
  /**
   * Remembers which collapsible sections are closed, per browser, under this key. Omit and
   * every section opens again on the next visit.
   */
  storageKey?: string;
  /**
   * A drag handle on the panel's right edge (the Chats panel's, EVO-419). With it the panel takes
   * its width from `--chats-nav-w` in `style` (`.pxl-nav2--resizable`).
   */
  resizer?: ReactNode;
  /** Inline style on the panel root, e.g. the resizable panel's width variable. */
  style?: CSSProperties;
}

const collapsedKey = (key: string) => `pxl-nav2:collapsed:${key}`;

function readCollapsed(key: string | undefined): string[] {
  if (!key) return [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(collapsedKey(key)) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeCollapsed(key: string | undefined, ids: string[]) {
  if (!key) return;
  try {
    localStorage.setItem(collapsedKey(key), JSON.stringify(ids));
  } catch {
    // Storage blocked or full: the section still toggles, it just won't be remembered.
  }
}

/**
 * Pattern: **Sidebar nav level 2** - the secondary submenu panel (188px) that
 * appears beside the rail when a level-1 item owns sub-pages. A section title
 * plus a list of items; an item with `children` becomes an accordion group.
 */
export function SidebarNavLevel2({
  title,
  items,
  activeId,
  onSelect,
  headerAction,
  className,
  getHref,
  sections,
  storageKey,
  resizer,
  style,
}: SidebarNavLevel2Props) {
  const [collapsed, setCollapsed] = useState<string[]>(() => readCollapsed(storageKey));
  const toggleSection = (id: string) =>
    setCollapsed((c) => {
      const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
      writeCollapsed(storageKey, next);
      return next;
    });
  const [open, setOpen] = useState<string[]>(() =>
    items.filter((i) => i.children?.some((c) => c.id === activeId)).map((i) => i.id),
  );

  // Keep the group that owns the active page expanded as the route changes -
  // otherwise navigating (e.g. via a breadcrumb) could leave the current page's
  // group collapsed and the active row hidden.
  useEffect(() => {
    const owner = items.find((i) => i.children?.some((c) => c.id === activeId));
    if (owner) setOpen((o) => (o.includes(owner.id) ? o : [...o, owner.id]));
    // Only react to the active id; `items` is stable config.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const toggle = (id: string) =>
    setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));

  /** A leaf row - a link when `getHref` supplies one, else a button. */
  const leaf = (
    id: string,
    label: string,
    extraClass: string,
    avatarSrc?: string,
    avatar?: ReactNode,
    trailing?: ReactNode,
  ) => {
    const className = `pxl-nav2__item${extraClass}${id === activeId ? ' pxl-nav2__item--active' : ''}`;
    const current = id === activeId ? 'page' : undefined;
    // An avatar sits before the label; the pair is grouped so the item's
    // `space-between` keeps them left without stretching the label away.
    const body = avatar ? (
      <span className="pxl-nav2__label-group">
        {avatar}
        <span className="pxl-nav2__label">{label}</span>
      </span>
    ) : avatarSrc ? (
      <span className="pxl-nav2__label-group">
        <img className="pxl-nav2__avatar" src={avatarSrc} alt="" aria-hidden="true" />
        <span className="pxl-nav2__label">{label}</span>
      </span>
    ) : (
      label
    );
    const content = (
      <>
        {body}
        {trailing}
      </>
    );
    const href = getHref?.(id);
    if (href !== undefined) {
      const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onSelect?.(id);
      };
      return (
        <a key={id} href={href} className={className} aria-current={current} onClick={onClick}>
          {content}
        </a>
      );
    }
    return (
      <button
        key={id}
        type="button"
        className={className}
        aria-current={current}
        onClick={() => onSelect?.(id)}
      >
        {content}
      </button>
    );
  };

  return (
    <div
      className={['pxl-nav2', resizer ? 'pxl-nav2--resizable' : '', className]
        .filter(Boolean)
        .join(' ')}
      aria-label={`${title} navigation`}
      style={style}
    >
      <div className="pxl-nav2__title">
        <span>{title}</span>
        {headerAction}
      </div>
      {sections && items.length > 0 && (
        <div className="pxl-nav2__list">
          {items.map((item) =>
            leaf(item.id, item.label, '', item.avatarSrc, item.avatar, item.trailing),
          )}
        </div>
      )}
      {sections ? (
        sections.map((section) => {
          const closed = Boolean(section.collapsible) && collapsed.includes(section.id);
          const rows = closed ? section.items.filter((i) => i.id === activeId) : section.items;
          const listId = `pxl-nav2-section-${section.id}`;
          // A section with no title is a plain run of rows, like the panel's own `items`.
          if (!section.title)
            return (
              <div key={section.id} className="pxl-nav2__list">
                {section.items.map((item) =>
                  leaf(item.id, item.label, '', item.avatarSrc, item.avatar, item.trailing),
                )}
              </div>
            );
          return (
            <section key={section.id} className="pxl-nav2__section" aria-label={section.title}>
              <div className="pxl-nav2__section-title">
                {section.collapsible ? (
                  <button
                    type="button"
                    className={`pxl-nav2__section-toggle${closed ? '' : ' is-open'}`}
                    aria-expanded={!closed}
                    aria-controls={listId}
                    onClick={() => toggleSection(section.id)}
                  >
                    <span>{section.title}</span>
                    <span className="pxl-nav2__caret" aria-hidden="true" />
                  </button>
                ) : (
                  <span>{section.title}</span>
                )}
                {section.headerAction}
              </div>
              {rows.length > 0 && (
                <div className="pxl-nav2__list" id={listId}>
                  {rows.map((item) =>
                    leaf(item.id, item.label, '', item.avatarSrc, item.avatar, item.trailing),
                  )}
                </div>
              )}
              {closed ? null : section.after}
            </section>
          );
        })
      ) : (
        <div className="pxl-nav2__list">
          {items.map((item) =>
            item.children ? (
              <div key={item.id} className="pxl-nav2__group">
                <button
                  type="button"
                  className={`pxl-nav2__item pxl-nav2__item--accordion${
                    open.includes(item.id) ? ' is-open' : ''
                  }`}
                  onClick={() => toggle(item.id)}
                  aria-expanded={open.includes(item.id)}
                >
                  <span>{item.label}</span>
                  <span className="pxl-nav2__chevron" aria-hidden="true" />
                </button>
                {open.includes(item.id)
                  ? item.children.map((child) =>
                      leaf(child.id, child.label, ' pxl-nav2__item--child'),
                    )
                  : null}
              </div>
            ) : (
              leaf(item.id, item.label, '', item.avatarSrc, item.avatar, item.trailing)
            ),
          )}
        </div>
      )}
      {resizer}
    </div>
  );
}
