'use client';

import { Fragment, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Popover } from '../Popover';
import { PopoverDivider } from '../PopoverSubmenu';
import { PopoverListItem } from '../Popover';
import { Tooltip } from '../Tooltip';
import { ChevronDown, MoreHorizontal } from '../icons';

/** One menu entry: an action or a link. Text-only (rule/popover-no-icons). */
export interface MenuAction {
  label: ReactNode;
  onClick?: () => void;
  href?: string;
  /** Open the link in a new tab (a printable page, a PDF). */
  newTab?: boolean;
  /** Leave the item out (e.g. not allowed for this role). */
  hidden?: boolean;
}

/** Groups render with a divider between them; empty groups drop out. */
export type MenuGroups = MenuAction[][];

function MenuItems({ groups, close }: { groups: MenuGroups; close: () => void }) {
  const router = useRouter();
  const visible = groups.map((g) => g.filter((a) => !a.hidden)).filter((g) => g.length > 0);
  return (
    <>
      {visible.map((group, gi) => (
        <Fragment key={gi}>
          {gi > 0 && <PopoverDivider />}
          {group.map((a, i) => (
            <PopoverListItem
              key={i}
              onClick={() => {
                close();
                if (a.href && a.newTab) window.open(a.href, '_blank', 'noopener');
                else if (a.href) router.push(a.href);
                else a.onClick?.();
              }}
            >
              {a.label}
            </PopoverListItem>
          ))}
        </Fragment>
      ))}
    </>
  );
}

/**
 * A table row's ⋯ menu (index-page-format.md): a 36px ghost icon button with a
 * tooltip (rule/btn-icon-36, rule/btn-icon-tooltip) opening a Popover. Put
 * "View details" first. Clicks inside don't reach an interactive row.
 */
export function RowActions({ groups, label }: { groups: MenuGroups; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span onClick={(e) => e.stopPropagation()}>
      <Popover
        isOpen={open}
        onClose={() => setOpen(false)}
        placement="bottom-end"
        trigger={
          <Tooltip content="Actions" placement="left">
            <Button
              variant="ghost"
              iconOnly
              aria-label={label}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              <Icon size="sm">
                <MoreHorizontal />
              </Icon>
            </Button>
          </Tooltip>
        }
      >
        <MenuItems groups={groups} close={() => setOpen(false)} />
      </Popover>
    </span>
  );
}

/**
 * The page title's ⋯ menu: a page title holds at most two buttons, so the
 * actions past the primary one sit here, a ghost icon button right of it.
 */
export function PageMoreActions({ groups, label = 'More actions' }: { groups: MenuGroups; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      trigger={
        <Tooltip content={label} placement="bottom">
          <Button variant="ghost" iconOnly aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <Icon size="sm">
              <MoreHorizontal />
            </Icon>
          </Button>
        </Tooltip>
      }
    >
      <MenuItems groups={groups} close={() => setOpen(false)} />
    </Popover>
  );
}

/**
 * The title bar's "Actions ▾" menu (details-page-format.md § C): one button
 * opening the record's actions — Edit, status changes, Delete last.
 */
export function ActionsMenu({
  groups,
  label = 'Actions',
  variant = 'primary',
}: {
  groups: MenuGroups;
  label?: string;
  variant?: 'primary' | 'secondary';
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      trigger={
        <Button
          variant={variant}
          rightIcon={<ChevronDown size={16} aria-hidden="true" />}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {label}
        </Button>
      }
    >
      <MenuItems groups={groups} close={() => setOpen(false)} />
    </Popover>
  );
}
