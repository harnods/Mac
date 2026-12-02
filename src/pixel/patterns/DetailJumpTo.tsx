'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Input } from '../Input';
import { Popover, PopoverListItem } from '../Popover';
import { Text } from '../Text';
import { Tooltip } from '../Tooltip';
import { ChevronDown } from '../icons';

export interface JumpItem {
  id: string;
  /** The record's name / number. */
  primary: string;
  /** An optional caption under it (e.g. a status). */
  secondary?: ReactNode;
  /** Where choosing it goes. */
  href: string;
}

/**
 * Pattern: **DetailJumpTo** — the "Jump to…" switcher beside a detail page's
 * title (details-page-format.md, erp-app `DetailJumpTo.vue`): a small ghost
 * chevron button opening a 304px searchable popover of sibling records, so the
 * user hops to another record without going back to the list. Only the
 * chevron opens it — the H1 stays plain text. Put it in the Page's
 * `titleAdornment`, after the status badge.
 *
 * `items` is what shows with no search; `searchItems` (default: `items`) is
 * what a search runs over, e.g. active records listed, all records searchable.
 */
export function DetailJumpTo({
  currentId,
  items,
  searchItems = items,
  label = 'Switch record',
  emptyText = 'No records found',
}: {
  currentId: string;
  items: JumpItem[];
  searchItems?: JumpItem[];
  label?: string;
  emptyText?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const list = q ? searchItems.filter((i) => i.primary.toLowerCase().includes(q)) : items;

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <Popover
      isOpen={open}
      onClose={close}
      placement="bottom-start"
      minWidth={304}
      trigger={
        <Tooltip content={label} placement="bottom">
          <Button
            variant="ghost"
            iconOnly
            aria-label={label}
            aria-expanded={open}
            onClick={() => (open ? close() : setOpen(true))}
          >
            <Icon size="sm">
              <ChevronDown />
            </Icon>
          </Button>
        </Tooltip>
      }
    >
      <div style={{ width: 304, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: 'var(--mp-spacing-3)' }}>
          <Input
            variant="search"
            aria-label={label}
            value={query}
            autoFocus
            isFullWidth
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery('')}
          />
        </div>
        <div style={{ maxHeight: 320, overflowY: 'auto', paddingBottom: 'var(--mp-spacing-1)' }}>
          {list.length === 0 ? (
            <div style={{ padding: 'var(--mp-spacing-3)' }}>
              <Text size="body" style={{ color: 'var(--mp-colors-text-secondary)' }}>
                {emptyText}
              </Text>
            </div>
          ) : (
            list.map((it) => (
              <PopoverListItem
                key={it.id}
                isActive={it.id === currentId}
                onClick={() => {
                  close();
                  if (it.id !== currentId) router.push(it.href);
                }}
              >
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                    {it.primary}
                  </span>
                  {it.secondary ? (
                    <Text as="span" size="body-small" style={{ color: 'var(--mp-colors-text-secondary)' }}>
                      {it.secondary}
                    </Text>
                  ) : null}
                </span>
              </PopoverListItem>
            ))
          )}
        </div>
      </div>
    </Popover>
  );
}
