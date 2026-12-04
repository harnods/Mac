'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { ButtonGroup } from '../ButtonGroup';
import { Drawer, DrawerBody, DrawerCloseButton, DrawerFooter, DrawerHeader } from '../Drawer';
import { Input } from '../Input';
import { Select } from '../Select';
import { Text } from '../Text';
import { Tooltip } from '../Tooltip';
import { CircleMinus, Plus } from '../icons';
import { EmptyState } from './EmptyState';

/** One thing that can be assigned: a person, usually. */
export interface AssignItem {
  id: string;
  name: string;
  /** Second line under the name ("Barista · Bar"). */
  description?: string | null;
  /** Avatar image; the name's initials stand in without one. */
  photoUrl?: string | null;
}

export interface AssignDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Drawer title: "Assign crew". */
  title: string;
  /** The line above the two columns: "Which crew can take Annual leave?" */
  question: ReactNode;
  /** Everything that can be assigned. */
  items: AssignItem[];
  /** The ids assigned when the drawer opens. */
  value: string[];
  /** Confirmed with the primary button. Cancel and × drop the changes. */
  onConfirm: (ids: string[], quantities: Record<string, string>, units: Record<string, string>) => void;
  /** Left column title: "Crew". */
  availableTitle: string;
  /** Right column title, shown with the count: "Assigned crew". */
  assignedTitle: string;
  /** Primary button; defaults to the drawer title. */
  confirmLabel?: string;
  /** aria-label of the two search fields. */
  searchLabel?: string;
  /** Show each row's avatar (people); off for things like items. Default on. */
  showAvatar?: boolean;
  /**
   * Make a new one from the left search when nothing matches it exactly
   * (master data is added on the fly). Resolves to the new item, which is
   * then selected, or null when cancelled.
   */
  onCreate?: (name: string) => Promise<AssignItem | null>;
  /** A quantity for each assigned row, typed beside its remove button (a recipe's ingredients). */
  quantity?: {
    /** The quantities when the drawer opens, by id. */
    initial: Record<string, string>;
    /** Each row's unit when the drawer opens or the row is added ("g"). */
    unit: (item: AssignItem) => string;
    /** The units a row can switch to (g, kg); without it the unit shows as a suffix. */
    units?: (item: AssignItem) => string[];
    /** A unit's label in the list ("Pcs"). */
    unitLabel?: (unit: string) => string;
    /** Cleans what is typed (decimal comma, thousands dots). */
    clean?: (raw: string) => string;
  };
}

const secondary = { color: 'var(--mp-colors-text-secondary)' };
const truncate = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

const matches = (item: AssignItem, q: string) =>
  !q || item.name.toLowerCase().includes(q) || (item.description ?? '').toLowerCase().includes(q);

/** One column: its search, its title with a bulk action, then the rows (or an empty state). */
function Column({
  title,
  items,
  search,
  onSearch,
  searchLabel,
  bulkLabel,
  onBulk,
  rowIcon,
  rowTooltip,
  rowLabel,
  onRow,
  emptyTitle,
  emptyDescription,
  showAvatar,
  extra,
  rowExtra,
}: {
  title: string;
  items: AssignItem[];
  search: string;
  onSearch: (value: string) => void;
  searchLabel: string;
  bulkLabel?: string;
  onBulk: () => void;
  rowIcon: ReactNode;
  /** What the row's icon button does, in a word: an icon alone doesn't say. */
  rowTooltip: string;
  rowLabel: (item: AssignItem) => string;
  onRow: (id: string) => void;
  emptyTitle: string;
  emptyDescription: string;
  showAvatar: boolean;
  /** Below the title: a create action for the search. */
  extra?: ReactNode;
  /** Beside a row's button: its quantity field. */
  rowExtra?: (item: AssignItem) => ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--mp-spacing-4)', minWidth: 0, minHeight: 0 }}>
      <Input
        variant="search"
        aria-label={searchLabel}
        value={search}
        isFullWidth
        onChange={(e) => onSearch(e.target.value)}
        onClear={() => onSearch('')}
      />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--mp-spacing-3)',
          minHeight: 'var(--mp-sizes-9)',
        }}
      >
        <Text as="h3" size="h3" weight="semiBold">
          {title}
        </Text>
        {bulkLabel && (
          <Button type="button" variant="textLink" onClick={onBulk}>
            {bulkLabel}
          </Button>
        )}
      </div>
      {extra}
      {items.length === 0 ? (
        <EmptyState inline title={emptyTitle} description={emptyDescription} />
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, overflowY: 'auto', minHeight: 0 }}>
          {items.map((item) => (
            <li
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--mp-spacing-3)',
                padding: 'var(--mp-spacing-3) 0',
                borderBottom: 'var(--mp-border-widths-sm) solid var(--mp-colors-border-default)',
              }}
            >
              {showAvatar && <Avatar src={item.photoUrl ?? undefined} alt={item.name} fallback={item.name} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text as="p" size="body" style={truncate}>
                  {item.name}
                </Text>
                {item.description && (
                  <Text as="p" size="body-small" style={{ ...secondary, ...truncate }}>
                    {item.description}
                  </Text>
                )}
              </div>
              {rowExtra?.(item)}
              <Tooltip content={rowTooltip} placement="left">
                <Button type="button" variant="ghost" iconOnly aria-label={rowLabel(item)} onClick={() => onRow(item.id)}>
                  {rowIcon}
                </Button>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Pattern: **AssignDrawer** — pick who (or what) something applies to, in two
 * columns: on the left everything still available, each row with an add
 * button; on the right what is assigned, each row with a remove button. Each
 * column has its own search, plus "Add all" / "Clear selection". The choice is
 * a draft until the primary button confirms it.
 *
 * Ported from Talenta's AssignEmployeeDrawer (talenta-core, components/pattern).
 */
export function AssignDrawer({
  isOpen,
  onClose,
  title,
  question,
  items,
  value,
  onConfirm,
  availableTitle,
  assignedTitle,
  confirmLabel,
  searchLabel = 'Search',
  showAvatar = true,
  onCreate,
  quantity,
}: AssignDrawerProps) {
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [unitDraft, setUnitDraft] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [availableSearch, setAvailableSearch] = useState('');
  const [assignedSearch, setAssignedSearch] = useState('');

  // Start from the saved choice each time the drawer opens.
  const [wasOpen, setWasOpen] = useState(false);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      const known = new Set(items.map((i) => i.id));
      setDraft([...new Set(value)].filter((id) => known.has(id)));
      setQuantities(quantity?.initial ?? {});
      setUnitDraft({});
      setAvailableSearch('');
      setAssignedSearch('');
    }
  }

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const draftSet = useMemo(() => new Set(draft), [draft]);
  const available = items.filter((i) => !draftSet.has(i.id));
  // Assigned keeps the order things were added in.
  const assigned = draft.map((id) => byId.get(id)).filter((i): i is AssignItem => !!i);

  const qAvailable = availableSearch.trim().toLowerCase();
  const qAssigned = assignedSearch.trim().toLowerCase();
  const shownAvailable = available.filter((i) => matches(i, qAvailable));
  const shownAssigned = assigned.filter((i) => matches(i, qAssigned));
  const createName = availableSearch.trim();
  const canCreate = !!onCreate && !!createName && !items.some((i) => i.name.toLowerCase() === qAvailable);
  async function create() {
    if (!onCreate || creating) return;
    setCreating(true);
    const made = await onCreate(createName);
    setCreating(false);
    if (made) {
      setDraft((d) => (d.includes(made.id) ? d : [...d, made.id]));
      setAvailableSearch('');
    }
  }

  return (
    <Drawer isOpen={isOpen} onClose={onClose} size={quantity ? '2xl' : 'xl'} isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <DrawerHeader>
        {title}
        <DrawerCloseButton onClose={onClose} />
      </DrawerHeader>
      <DrawerBody>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--mp-spacing-6)', height: '100%', minHeight: 0 }}>
          <Text as="p" size="body" weight="semiBold">
            {question}
          </Text>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) var(--mp-border-widths-sm) minmax(0, 1fr)',
              columnGap: 'var(--mp-spacing-6)',
              flex: 1,
              minHeight: 0,
            }}
          >
            <Column
              title={availableTitle}
              items={shownAvailable}
              search={availableSearch}
              onSearch={setAvailableSearch}
              searchLabel={`${searchLabel}: ${availableTitle}`}
              bulkLabel={shownAvailable.length > 0 ? 'Add all' : undefined}
              onBulk={() => setDraft((d) => [...d, ...shownAvailable.map((i) => i.id)])}
              rowIcon={<Plus size={20} aria-hidden="true" />}
              rowTooltip="Add"
              rowLabel={(i) => `Add ${i.name}`}
              onRow={(id) => setDraft((d) => (d.includes(id) ? d : [...d, id]))}
              showAvatar={showAvatar}
              extra={
                canCreate ? (
                  <div>
                    <Button type="button" variant="textLink" onClick={create} isDisabled={creating}>
                      {creating ? 'Creating…' : `Create “${createName}”`}
                    </Button>
                  </div>
                ) : undefined
              }
              emptyTitle={available.length === 0 ? "You're all set" : 'No results found'}
              emptyDescription={available.length === 0 ? 'Nothing more to assign.' : 'Try another search.'}
            />
            <div aria-hidden="true" style={{ background: 'var(--mp-colors-border-default)' }} />
            <Column
              title={`${assignedTitle} (${assigned.length})`}
              items={shownAssigned}
              search={assignedSearch}
              onSearch={setAssignedSearch}
              searchLabel={`${searchLabel}: ${assignedTitle}`}
              bulkLabel={assigned.length > 0 ? 'Clear selection' : undefined}
              onBulk={() => setDraft([])}
              rowIcon={<CircleMinus size={20} aria-hidden="true" />}
              rowTooltip="Remove"
              rowLabel={(i) => `Remove ${i.name}`}
              onRow={(id) => setDraft((d) => d.filter((x) => x !== id))}
              showAvatar={showAvatar}
              rowExtra={
                quantity
                  ? (item) => {
                      const unit = unitDraft[item.id] ?? quantity.unit(item);
                      // Always a unit list, so every row's fields line up (one unit is still shown).
                      const listed = quantity.units?.(item) ?? [];
                      const choices = listed.includes(unit) || !unit ? listed : [unit, ...listed];
                      const canSwitch = choices.length > 0;
                      return (
                        <div style={{ display: 'flex', gap: 'var(--mp-spacing-2)', flex: 'none' }}>
                          <div style={{ width: 'var(--mp-sizes-22)' }}>
                            <Input
                              aria-label={`Quantity of ${item.name}`}
                              inputMode="decimal"
                              autoComplete="off"
                              isFullWidth
                              suffix={canSwitch ? undefined : unit}
                              value={quantities[item.id] ?? ''}
                              onChange={(e) => {
                                const v = quantity.clean ? quantity.clean(e.target.value) : e.target.value;
                                setQuantities((q) => ({ ...q, [item.id]: v }));
                              }}
                            />
                          </div>
                          {canSwitch && (
                            <div style={{ width: 'var(--mp-sizes-22)' }}>
                              <Select
                                aria-label={`Unit of ${item.name}`}
                                isFullWidth
                                value={unit}
                                onChange={(e) => setUnitDraft((u) => ({ ...u, [item.id]: e.target.value }))}
                                options={choices.map((c) => ({ value: c, label: quantity.unitLabel?.(c) ?? c }))}
                              />
                            </div>
                          )}
                        </div>
                      );
                    }
                  : undefined
              }
              emptyTitle={assigned.length === 0 ? 'Nothing selected' : 'No results found'}
              emptyDescription={assigned.length === 0 ? 'Add from the list on the left.' : 'Try another search.'}
            />
          </div>
        </div>
      </DrawerBody>
      <DrawerFooter>
        <ButtonGroup footer>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              // Each kept row's unit: what was picked here, else what it had.
              const units = Object.fromEntries(
                draft.map((id) => {
                  const item = byId.get(id);
                  return [id, unitDraft[id] ?? (item && quantity ? quantity.unit(item) : '')];
                }),
              );
              onConfirm(draft, quantities, units);
              onClose();
            }}
          >
            {confirmLabel ?? title}
          </Button>
        </ButtonGroup>
      </DrawerFooter>
    </Drawer>
  );
}
