'use client';

import { type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../../../data/pixelIconBase';

export interface SidebarNavItem {
  id: string;
  label: string;
  /** Pixel icon base name - renders `{icon}-outline` / `{icon}-fill` from the CDN. */
  icon: string;
  /**
   * A mask image for an icon Pixel's CDN does not have yet, used for both
   * states in place of `{icon}-outline` / `{icon}-fill`.
   */
  mask?: string;
  /** A rounded avatar image (e.g. an agent's). When set it replaces the icon. */
  avatarSrc?: string;
  /** Marks the item that owns a level-2 submenu. */
  hasChildren?: boolean;
  /** A count beside the label; pinned to the icon's corner in the collapsed rail. */
  badge?: ReactNode;
}

export interface SidebarNavLevel1Props {
  /** Grouped nav items - each inner array is a section separated by a divider. */
  groups: SidebarNavItem[][];
  /**
   * Optional section header per group (by index) - an uppercase label above the
   * group (e.g. "ASSISTANT", "AGENTS"). A group with no title just gets the
   * divider it always had.
   */
  groupTitles?: (string | undefined)[];
  /**
   * Optional per-group row cap (by index). When set for a group, its items
   * scroll after that many rows instead of growing the rail — e.g. a long
   * Agents list capped at 8. Ignored in the collapsed rail.
   */
  groupMaxRows?: (number | undefined)[];
  activeId?: string;
  /** Rail mode (52px, icons only) vs full labelled mode (216px). Default full. */
  collapsed?: boolean;
  /** Show the collapse-toggle header row at the top. */
  showToggle?: boolean;
  onToggle?: () => void;
  /**
   * Accessible label for the collapse toggle. When omitted, it's derived from
   * `collapsed`: "Expand menu" when collapsed, "Collapse menu" when expanded.
   */
  toggleLabel?: string;
  /** `aria-expanded` for the toggle, when it controls an expandable region. */
  toggleExpanded?: boolean;
  onSelect?: (id: string) => void;
  /**
   * When provided and it returns an href for an item, that item renders as a
   * real `<a>` (role `link`) rather than a `<button>` - so router destinations
   * keep anchor semantics (open in new tab, middle-click, right-click). A plain
   * left-click still routes through `onSelect` (SPA navigation); modified clicks
   * fall through to the browser. Omit it for menu-style rails that only act via
   * `onSelect`.
   */
  getHref?: (id: string) => string | undefined;
  /** Footer slot (e.g. company id). */
  footer?: ReactNode;
}

/**
 * Pattern: **Sidebar nav level 1** - the primary navigation (Figma ERP master).
 * Light (`neutral-subtle`), grouped with dividers, expanded (216px) or an icon
 * `rail` (52px). Active item = `neutral-pressed` fill + brand text + filled
 * icon. Icons render from the Pixel CDN via a CSS mask (currentColor).
 */
export function SidebarNavLevel1({
  groups,
  groupTitles,
  groupMaxRows,
  activeId,
  collapsed = false,
  showToggle = false,
  onToggle,
  toggleLabel,
  toggleExpanded,
  onSelect,
  getHref,
  footer,
}: SidebarNavLevel1Props) {
  // Default the accessible label to the action the click performs: when the
  // rail is collapsed the toggle expands it, and vice versa. An explicit
  // `toggleLabel` from the app still wins.
  const resolvedToggleLabel = toggleLabel ?? (collapsed ? 'Expand menu' : 'Collapse menu');
  return (
    <nav className={`pxl-nav1${collapsed ? ' pxl-nav1--rail' : ''}`} aria-label="Main navigation">
      {showToggle ? (
        <div className="pxl-nav1__toggle-row">
          <button
            type="button"
            className="pxl-nav1__toggle"
            aria-label={resolvedToggleLabel}
            aria-expanded={toggleExpanded}
            onClick={onToggle}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {groups.map((group, gi) => {
        const maxRows = !collapsed ? groupMaxRows?.[gi] : undefined;
        const itemsClassName = `pxl-nav1__items${maxRows ? ' pxl-nav1__items--scroll' : ''}`;
        const itemsStyle = maxRows
          ? ({ '--pxl-nav1-max-rows': String(maxRows) } as CSSProperties)
          : undefined;
        return (
          <div key={gi} className="pxl-nav1__group">
            {groupTitles?.[gi] && !collapsed ? (
              <div className="pxl-nav1__section-title">{groupTitles[gi]}</div>
            ) : null}
            <div className={itemsClassName} style={itemsStyle}>
              {group.map((item) => {
                const active = item.id === activeId;
                const file = `${item.icon}-${active ? 'fill' : 'outline'}.svg`;
                const mask = item.mask ?? `url(${PIXEL_ICON_BASE}/${file}?v=${PIXEL_ICON_VERSION})`;
                const className = `pxl-nav1__item${active ? ' pxl-nav1__item--active' : ''}`;
                const icon = item.avatarSrc ? (
                  <img
                    className="pxl-nav1__avatar"
                    src={item.avatarSrc}
                    alt=""
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className="pxl-nav1__icon"
                    style={{ WebkitMaskImage: mask, maskImage: mask }}
                    aria-hidden="true"
                  />
                );
                const label = <span className="pxl-nav1__label">{item.label}</span>;
                // In the collapsed rail the visible label is hidden, so a pill
                // tooltip names the item on hover. The label stays in the DOM (just
                // visually hidden) so the control keeps its accessible name — no
                // native `title`, which would double up with the pill.
                const tooltip = collapsed ? (
                  <span className="pxl-nav1__tooltip" aria-hidden="true">
                    {item.label}
                  </span>
                ) : null;
                const badge = item.badge ? (
                  <span
                    style={collapsed ? { position: 'absolute', top: -4, right: -6 } : undefined}
                  >
                    {item.badge}
                  </span>
                ) : null;
                const href = getHref?.(item.id);

                if (href !== undefined) {
                  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
                    // Let the browser handle new-tab / new-window intents.
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onSelect?.(item.id);
                  };
                  return (
                    <a
                      key={item.id}
                      href={href}
                      className={className}
                      aria-current={active ? 'page' : undefined}
                      onClick={onClick}
                    >
                      {icon}
                      {label}
                      {badge}
                      {tooltip}
                    </a>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={className}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onSelect?.(item.id)}
                  >
                    {icon}
                    {label}
                    {badge}
                    {tooltip}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {footer ? <div className="pxl-nav1__footer">{footer}</div> : null}
    </nav>
  );
}
