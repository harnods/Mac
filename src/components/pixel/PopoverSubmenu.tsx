'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ChevronRight } from './icons';
import { PopoverListItem, type PopoverListItemProps } from './Popover';

/*
 * Apart from Popover.tsx because that module is eager (the app shell uses it):
 * only the lazily loaded Library uses submenus, so they stay out of the entry chunk.
 */

export interface PopoverIconItemProps extends PopoverListItemProps {
  /** A 20px icon before the label, only where the menu's design asks for one (rule/popover-no-icons). */
  leftIcon?: ReactNode;
}

/** A menu item with an icon before its label. */
export function PopoverIconItem({ leftIcon, className, children, ...rest }: PopoverIconItemProps) {
  return (
    <PopoverListItem
      className={['pxl-popover-list-item--icon', className].filter(Boolean).join(' ')}
      {...rest}
    >
      {leftIcon ? (
        <span className="pxl-popover-list-item__icon" aria-hidden="true">
          {leftIcon}
        </span>
      ) : null}
      <span className="pxl-popover-list-item__label">{children}</span>
    </PopoverListItem>
  );
}

/** A line between groups of menu items. */
export function PopoverDivider() {
  return <div role="separator" className="pxl-popover-divider" />;
}

export interface PopoverSubmenuProps {
  label: ReactNode;
  /** Optional: a menu without icons leaves it out (rule/popover-no-icons). */
  leftIcon?: ReactNode;
  /** The submenu's items: `PopoverListItem`s. */
  children: ReactNode;
}

/** How long the pointer may be away from an open submenu before it closes. */
const SUBMENU_CLOSE_MS = 150;

/**
 * A menu item that opens a second menu beside it (owner, 2026-11-15): on hover, click,
 * or the right arrow key. It opens to the right, or to the left when the right has no
 * room. It is drawn inside the first menu, so a click on it is not a click outside.
 */
export function PopoverSubmenu({ label, leftIcon, children }: PopoverSubmenuProps) {
  const itemRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<CSSProperties>({
    position: 'fixed',
    top: 0,
    left: 0,
    opacity: 0,
  });

  const cancelClose = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const show = () => {
    cancelClose();
    setOpen(true);
  };
  const hideSoon = () => {
    cancelClose();
    timer.current = setTimeout(() => setOpen(false), SUBMENU_CLOSE_MS);
  };
  useEffect(() => cancelClose, []);

  useLayoutEffect(() => {
    if (!open) return;
    const item = itemRef.current;
    const panel = panelRef.current;
    if (!item || !panel) return;
    const r = item.getBoundingClientRect();
    const gap = 4;
    const w = panel.offsetWidth;
    const h = panel.offsetHeight;
    const roomRight = window.innerWidth - r.right - gap >= w;
    const left = roomRight ? r.right + gap : Math.max(gap, r.left - w - gap);
    const top = Math.max(gap, Math.min(r.top - gap, window.innerHeight - h - gap));
    setStyle({ position: 'fixed', top, left });
  }, [open]);

  return (
    <div ref={itemRef} className="pxl-popover-submenu" onMouseEnter={show} onMouseLeave={hideSoon}>
      <PopoverIconItem
        aria-haspopup="true"
        aria-expanded={open}
        leftIcon={leftIcon}
        isActive={open}
        className="pxl-popover-submenu__trigger"
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            show();
            requestAnimationFrame(() =>
              panelRef.current?.querySelector<HTMLElement>('.pxl-popover-list-item')?.focus(),
            );
          }
        }}
      >
        <span className="pxl-popover-submenu__label">{label}</span>
        <ChevronRight size={16} aria-hidden="true" />
      </PopoverIconItem>
      {open && (
        <div
          ref={panelRef}
          className="pxl-popover pxl-popover--sub"
          style={style}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') {
              event.preventDefault();
              setOpen(false);
              itemRef.current?.querySelector<HTMLElement>('.pxl-popover-list-item')?.focus();
            }
          }}
        >
          <div className="pxl-popover-list">{children}</div>
        </div>
      )}
    </div>
  );
}
