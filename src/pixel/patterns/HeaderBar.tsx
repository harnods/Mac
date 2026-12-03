'use client';

import { type ReactNode, type Ref } from 'react';
import { PIXEL_ICON_BASE, PIXEL_ICON_VERSION } from '../data/pixelIconBase';
import { HeaderUserMenu, type HeaderUserMenuCompany } from './HeaderUserMenu';

export interface HeaderBarAction {
  id: string;
  /** CDN icon filename without extension, e.g. `add`, `help-outline`. */
  icon: string;
  label: string;
}

export interface HeaderBarUser {
  initials: string;
  name: string;
  company?: string;
  /** Active company id. Shows as the "Company ID" footer in the user dropdown. */
  companyId?: string;
  /** Companies to switch between. Two or more enables "Switch company >". */
  companies?: HeaderUserMenuCompany[];
}

export interface HeaderBarProps {
  /** Logo shown at top-left. Defaults to the Mekari Envoy wordmark. */
  logoSrc?: string;
  logoAlt?: string;
  /** Paint the logo solid white (its shape only), for a dark mark on the dark bar. */
  logoWhite?: boolean;
  /** Custom brand element (e.g. a brand-aware lockup). Overrides `logoSrc`. */
  brandSlot?: ReactNode;
  /** Center search pill placeholder. Off by default; pass a string to show the
   *  pill (the app shell wires it to universal search). */
  searchPlaceholder?: string | false;
  /** Right-aligned icon buttons. Empty by default (Envoy has none) - pass the
   *  ERP set (+ / help / inbox) for the ERP-style variant. */
  actions?: HeaderBarAction[];
  /** User snapshot (avatar initials + name + company) at the far right. */
  user?: HeaderBarUser;
  /**
   * Custom element for the far-right user region, rendered in place of the
   * static `user` snapshot. Use this to drop in an interactive account menu
   * while keeping the Header bar's chrome.
   */
  userSlot?: ReactNode;
  /** Interactive controls just left of the user snapshot (e.g. a notifications
   *  menu). Rendered after `actions`; use the `.pxl-headerbar__icon-btn` trigger. */
  actionsSlot?: ReactNode;
  onSearchClick?: () => void;
  /** Ref to the search pill, for a caller that observes it (e.g. its discovery). */
  searchRef?: Ref<HTMLButtonElement>;
  onActionClick?: (id: string) => void;
  /** When set, the logo becomes a button that runs this (e.g. go to Chat home).
   *  Without it the logo is a plain, non-interactive mark as before. */
  onLogoClick?: () => void;
  /** Rendered before the logo, e.g. the phone layout's navigation button. */
  leading?: ReactNode;
  children?: ReactNode;
}

/**
 * Pattern: the dark top **Header bar**. Left: the Mekari Envoy logo. Center: a
 * search pill. Right: optional icon actions + a user snapshot (avatar, name,
 * company - left-aligned text). Envoy omits the +/help/inbox icons by default;
 * pass `actions={ERP_HEADER_ACTIONS}` for the ERP variant.
 */
export function HeaderBar({
  logoSrc = '/mekari-envoy-logo.svg',
  logoAlt = 'Mekari Envoy',
  logoWhite = false,
  brandSlot,
  searchPlaceholder = false,
  actions = [],
  user,
  userSlot,
  actionsSlot,
  onSearchClick,
  searchRef,
  onActionClick,
  onLogoClick,
  leading,
  children,
}: HeaderBarProps) {
  // Show the platform's own modifier, not a Mac glyph on Windows. The hint is
  // visual only; whoever passes `onSearchClick` binds the shortcut itself.
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
  const searchShortcut = isMac ? '⌘K' : 'Ctrl K';
  const logo = <img className="pxl-headerbar__logo-img" data-white={logoWhite || undefined} src={logoSrc} alt={logoAlt} />;
  return (
    <header className="pxl-headerbar">
      <div className="pxl-headerbar__brand">
        {leading}
        {onLogoClick ? (
          <button
            type="button"
            className="pxl-headerbar__brand-btn"
            onClick={onLogoClick}
            title="Go to Chat"
          >
            {brandSlot ?? (
              <picture>
                {/* A phone shows the wordmark alone, leaving the right for search, inbox and you. */}
                <source media="(max-width: 767px)" srcSet="/envoy-wordmark.svg" />
                {logo}
              </picture>
            )}
          </button>
        ) : (
          (brandSlot ?? logo)
        )}
      </div>

      {searchPlaceholder !== false ? (
        <button
          type="button"
          className="pxl-headerbar__search"
          aria-label={searchPlaceholder || undefined}
          onClick={onSearchClick}
          ref={searchRef}
        >
          <span className="pxl-headerbar__search-icon" aria-hidden="true" />
          <span className="pxl-headerbar__search-text">{searchPlaceholder}</span>
          <span className="pxl-headerbar__search-kbd">{searchShortcut}</span>
        </button>
      ) : null}

      {children}

      <div className="pxl-headerbar__right">
        {actions.length > 0 ? (
          <div className="pxl-headerbar__actions">
            {actions.map((a) => {
              const mask = `url(${PIXEL_ICON_BASE}/${a.icon}.svg?v=${PIXEL_ICON_VERSION})`;
              return (
                <button
                  key={a.id}
                  type="button"
                  className="pxl-headerbar__icon-btn"
                  aria-label={a.label}
                  title={a.label}
                  onClick={() => onActionClick?.(a.id)}
                >
                  <span style={{ WebkitMaskImage: mask, maskImage: mask }} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        ) : null}
        {actionsSlot}
        {userSlot ??
          (user ? (
            <HeaderUserMenu user={user} companyId={user.companyId} companies={user.companies} />
          ) : null)}
      </div>
    </header>
  );
}
