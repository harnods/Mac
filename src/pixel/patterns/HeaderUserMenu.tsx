'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from '../icons';
import type { HeaderBarUser } from './HeaderBar';

export interface HeaderUserMenuCompany {
  id: string;
  name: string;
}

export interface HeaderUserMenuProps {
  /** The avatar/name/company snapshot shown on the trigger. */
  user: HeaderBarUser;
  /** Active company id, shown in the "Company ID" footer and checked in the list. */
  companyId?: string;
  /** Companies the person can switch to. Two or more shows "Switch company >". */
  companies?: HeaderUserMenuCompany[];
  onSignOut?: () => void;
  onSwitchCompany?: (id: string) => void;
}

/**
 * Pattern: the ERP `ErpUserMenu` dropdown behind the Header bar user snapshot.
 * Clicking the trigger opens a 277px card with two views: the account list
 * (Switch company >, Sign out, Company ID) and, behind "Switch company >", a
 * company list with the active one checked. Presentational and props-driven so
 * the Header bar pattern is interactive on its own; the app supplies the real
 * session-wired version through `HeaderBar`'s `userSlot`.
 */
export function HeaderUserMenu({
  user,
  companyId,
  companies = [],
  onSignOut,
  onSwitchCompany,
}: HeaderUserMenuProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'main' | 'company'>('main');
  const containerRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const canSwitchCompany = companies.length >= 2;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setView('main');
    setOpen(true);
  };

  const handleSwitch = (id: string) => {
    onSwitchCompany?.(id);
    setView('main');
    setOpen(false);
  };

  return (
    <div className="pxl-headerbar__usermenu" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="pxl-headerbar__user"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
      >
        <span className="pxl-headerbar__avatar" aria-hidden="true">
          {user.initials}
        </span>
        <span className="pxl-headerbar__user-text">
          <span className="pxl-headerbar__user-name">{user.name}</span>
          {user.company ? (
            <span className="pxl-headerbar__user-company">{user.company}</span>
          ) : null}
        </span>
      </button>

      {open && (
        <div className="account-usermenu" id={panelId}>
          {view === 'main' ? (
            <>
              <div className="account-usermenu__group">
                {canSwitchCompany && (
                  <button
                    type="button"
                    className="account-usermenu__row"
                    onClick={() => setView('company')}
                  >
                    <span className="account-usermenu__label">Switch company</span>
                    <ChevronRight
                      size={16}
                      aria-hidden="true"
                      className="account-usermenu__chevron"
                    />
                  </button>
                )}
                <button
                  type="button"
                  className="account-usermenu__row"
                  onClick={() => {
                    onSignOut?.();
                    setOpen(false);
                  }}
                >
                  <span className="account-usermenu__label">Sign out</span>
                </button>
              </div>

              {companyId && (
                <>
                  <div className="account-usermenu__divider" />
                  <p className="account-usermenu__company-id">Company ID: {companyId}</p>
                </>
              )}
            </>
          ) : (
            <>
              <div className="account-usermenu__subhead">
                <button
                  type="button"
                  className="account-usermenu__back"
                  onClick={() => setView('main')}
                  aria-label="Back"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span className="account-usermenu__subtitle">Company list</span>
              </div>
              <ul className="account-usermenu__companies">
                {companies.map((c) => {
                  const active = c.id === companyId;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className="account-usermenu__company"
                        onClick={() => handleSwitch(c.id)}
                        aria-current={active || undefined}
                      >
                        <span className="account-usermenu__company-text">
                          <span className="account-usermenu__company-name">{c.name}</span>
                          <span className="account-usermenu__company-sub">Company ID: {c.id}</span>
                        </span>
                        {active && (
                          <Check
                            size={16}
                            aria-hidden="true"
                            className="account-usermenu__company-check"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
