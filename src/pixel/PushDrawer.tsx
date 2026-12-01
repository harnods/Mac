'use client';

import { useEffect, useId, type ReactNode } from 'react';
import { cx } from './cx';
import type { DrawerSize } from './Drawer';
import { DrawerContext } from './drawerContext';

/**
 * A Drawer that pushes instead of floating: the panel sits in the page's own flow (a flex
 * sibling of the content beside it), so that content narrows rather than being covered. No
 * overlay, no portal, no focus trap; Esc still closes it when `isCloseOnEsc`. Takes the same
 * DrawerHeader / DrawerBody / DrawerFooter children as Drawer. Its own module (not a Drawer
 * prop) so the entry chunk, which carries Drawer, does not carry it.
 */
export function PushDrawer({
  isOpen,
  onClose,
  size = 'md',
  isCloseOnEsc = false,
  'aria-labelledby': ariaLabelledBy,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  size?: DrawerSize;
  isCloseOnEsc?: boolean;
  'aria-labelledby'?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!isOpen || !isCloseOnEsc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isCloseOnEsc, onClose]);
  if (!isOpen) return null;
  return (
    <PushPanel size={size} ariaLabelledBy={ariaLabelledBy}>
      {children}
    </PushPanel>
  );
}

/** Its own component so useId runs only once the panel is open. */
function PushPanel({
  size,
  ariaLabelledBy,
  children,
}: {
  size: DrawerSize;
  ariaLabelledBy?: string;
  children: ReactNode;
}) {
  const autoId = useId();
  const labelledBy = ariaLabelledBy ?? autoId;
  return (
    <DrawerContext.Provider value={{ ariaLabelledBy: labelledBy }}>
      <aside
        className={cx('pxl-drawer', 'pxl-drawer--inline', `pxl-drawer--${size}`)}
        aria-labelledby={labelledBy}
      >
        {children}
      </aside>
    </DrawerContext.Provider>
  );
}
