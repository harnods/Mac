'use client';

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from './icons';

export interface AutocompleteOption {
  label: string;
  value: string;
  /** A caption under the label in the popover (e.g. a crew's job position);
   *  searched too. */
  description?: string;
  isDisabled?: boolean;
  /** Draw a divider under this row (e.g. after pinned choices); hidden while searching. */
  dividerAfter?: boolean;
}

export interface AutocompleteProps {
  options: AutocompleteOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: ReactNode;
  isSearchable?: boolean;
  isClearable?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  isFullWidth?: boolean;
  emptyText?: string;
  className?: string;
  /** Optional leading icon rendered inside the field, before the value (e.g. a
   *  model/vendor mark). Decorative — kept out of the accessible name. */
  leftIcon?: ReactNode;
  /** Accessible name for the combobox (there is no visible label of its own). */
  'aria-label'?: string;
  /** Id of the combobox element (so a FormControl's htmlFor can name it). */
  id?: string;
  /**
   * Add new on the fly (owner rule for master data): when the typed text
   * matches no option exactly, the list ends with an "Add “…”" row that calls
   * this and selects the value it returns. The caller adds the new option.
   */
  onCreate?: (text: string) => Promise<{ value: string } | { error: string }>;
  /** Label of the create row. Default: Add “text”. */
  createLabel?: (text: string) => string;
  /** `ghost`: no border or fill until hovered/open, sized to its value (e.g. a unit switch next to a title). */
  variant?: 'default' | 'ghost';
}

/**
 * React port of Pixel 3's `MpAutocomplete`
 * (docs.mekari.design/components/autocomplete.html) — the popover-drawn
 * dropdown the Pixel design system uses for EVERY select-like field, per
 * `rule/select-filter-combobox` (Pixel design rules):
 * native `<select>`/`MpSelect` is banned outright, `ErpFilterSelect`
 * (a thin wrapper over this) is mandatory instead. Covers the real
 * component's core props (`data`→`options`, `is-searchable`,
 * `is-clearable`, `placeholder`) — `is-loading`/`is-infinity-scroll`/
 * suggestion-grouping/`use-portal` aren't ported, same trimming
 * rationale as elsewhere in this library.
 *
 * Accessibility follows the ARIA combobox pattern
 * (w3.org/WAI/ARIA/apg/patterns/combobox): the text `<input>` itself IS the
 * combobox (`role="combobox"`, `aria-expanded`, `aria-controls`,
 * `aria-activedescendant`, `aria-autocomplete="list"`) — it is NEVER nested
 * inside a `<button>` (interactive-nesting is invalid and hides the input from
 * assistive tech). When collapsed and not editing, a focusable value element
 * takes the same combobox role so the control is reachable and operable by
 * keyboard. The popup is a `role="listbox"` of `role="option"` rows, driven by
 * ArrowUp/ArrowDown/Home/End/Enter/Escape.
 */
export function Autocomplete({
  options,
  value,
  onChange,
  placeholder = 'Select an option',
  isSearchable = true,
  isClearable = false,
  isDisabled = false,
  isInvalid = false,
  isFullWidth = true,
  emptyText = 'No results found',
  className,
  leftIcon,
  'aria-label': ariaLabel,
  id,
  onCreate,
  createLabel = (text) => `Add “${text}”`,
  variant = 'default',
}: AutocompleteProps) {
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const valueRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  // The menu is portaled to <body> so an overflow-clipping ancestor (a modal, a
  // table's scroll box) cannot cut it off; its position tracks the control.
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  const positionMenu = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const up = spaceBelow < 300 && rect.top > spaceBelow;
    setDropUp(up);
    setMenuStyle({
      position: 'fixed',
      left: rect.left,
      // A ghost field is only as wide as its value; its menu needs room.
      width: variant === 'ghost' ? Math.max(rect.width, 160) : rect.width,
      right: 'auto',
      ...(up
        ? { bottom: window.innerHeight - rect.top + 4, top: 'auto' }
        : { top: rect.bottom + 4, bottom: 'auto' }),
    });
  }, [variant]);

  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const selected = options.find((o) => o.value === value) ?? null;

  const filtered =
    isSearchable && query.trim()
      ? options.filter((o) =>
          `${o.label} ${o.description ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
        )
      : options;

  const typed = query.trim();
  const canCreate =
    !!onCreate && isSearchable && !!typed && !options.some((o) => o.label.toLowerCase() === typed.toLowerCase());
  // The create row sits after the options, so it is the last highlight slot.
  const createIndex = canCreate ? filtered.length : -1;
  const rowCount = filtered.length + (canCreate ? 1 : 0);

  async function create() {
    if (!onCreate || !canCreate || creating) return;
    setCreating(true);
    setCreateError(null);
    const res = await onCreate(typed);
    setCreating(false);
    if ('error' in res) {
      setCreateError(res.error);
      return;
    }
    onChange(res.value);
    setIsOpen(false);
    setQuery('');
    requestAnimationFrame(() => valueRef.current?.focus());
  }

  const activeOptionId =
    isOpen && rowCount > 0 && highlighted < rowCount
      ? optionId(highlighted)
      : undefined;

  useEffect(() => {
    if (!isOpen) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      // The menu lives in a portal (outside the wrapper), so it has to be checked
      // too or clicking an option would read as an outside click and close first.
      if (wrapperRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setIsOpen(false);
      setQuery('');
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isOpen]);

  // Keep the portaled menu pinned to the control while scrolling/resizing.
  useEffect(() => {
    if (!isOpen) return;
    const reposition = () => positionMenu();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [isOpen, positionMenu]);

  // Reset the active row whenever the visible list changes (open or a new
  // filter): start on the selected option when it is still visible, else the
  // first row.
  useEffect(() => {
    if (!isOpen) return;
    const selectedIdx = filtered.findIndex((o) => o.value === value);
    setHighlighted(selectedIdx >= 0 ? selectedIdx : 0);
    // Re-run when the filtered set identity changes (query typing / open).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, query]);

  // Keep the active row scrolled into view as the user arrows through.
  useEffect(() => {
    if (!isOpen) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `#${CSS.escape(optionId(highlighted))}`,
    );
    node?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlighted, isOpen]);

  function open() {
    if (isDisabled) return;
    // Measure the control and pin the (portaled) menu to it, flipping up when the
    // control sits near the viewport bottom. ~300px covers the menu's max height.
    positionMenu();
    setIsOpen(true);
    requestAnimationFrame(() => {
      if (isSearchable) inputRef.current?.focus();
      else valueRef.current?.focus();
    });
  }

  function close() {
    setIsOpen(false);
    setQuery('');
    setCreateError(null);
  }

  function select(option: AutocompleteOption) {
    if (option.isDisabled) return;
    onChange(option.value);
    setIsOpen(false);
    setQuery('');
    // Return focus to the collapsed trigger for a keyboard-friendly close.
    requestAnimationFrame(() => valueRef.current?.focus());
  }

  function moveHighlight(direction: 1 | -1) {
    if (rowCount === 0) return;
    setHighlighted((current) => {
      let next = current;
      for (let i = 0; i < rowCount; i += 1) {
        next = (next + direction + rowCount) % rowCount;
        if (next === createIndex || !filtered[next].isDisabled) return next;
      }
      return current;
    });
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (isDisabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        moveHighlight(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        moveHighlight(-1);
        break;
      case 'Home':
        e.preventDefault();
        setHighlighted(filtered.findIndex((o) => !o.isDisabled));
        break;
      case 'End':
        e.preventDefault();
        setHighlighted(rowCount - 1);
        break;
      case 'Enter': {
        e.preventDefault();
        if (highlighted === createIndex) {
          void create();
          break;
        }
        const option = filtered[highlighted];
        if (option) select(option);
        break;
      }
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        requestAnimationFrame(() => valueRef.current?.focus());
        break;
      case 'Tab':
        close();
        break;
    }
  }

  const comboboxAria = {
    id,
    role: 'combobox' as const,
    'aria-label': ariaLabel,
    'aria-expanded': isOpen,
    'aria-controls': isOpen ? listboxId : undefined,
    'aria-activedescendant': activeOptionId,
    'aria-haspopup': 'listbox' as const,
    'aria-invalid': isInvalid || undefined,
    'aria-disabled': isDisabled || undefined,
  };

  return (
    <div
      ref={wrapperRef}
      className={[
        'pxl-autocomplete',
        isFullWidth && variant !== 'ghost' && 'pxl-autocomplete--full',
        variant === 'ghost' && 'pxl-autocomplete--ghost',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className="pxl-autocomplete__control"
        data-invalid={isInvalid}
        data-open={isOpen}
        data-disabled={isDisabled}
        onClick={() => {
          if (!isOpen) open();
        }}
        onKeyDown={handleKeyDown}
      >
        {leftIcon && (
          <span className="pxl-autocomplete__left-icon" aria-hidden="true">
            {leftIcon}
          </span>
        )}
        {isOpen && isSearchable ? (
          <input
            ref={inputRef}
            {...comboboxAria}
            aria-autocomplete="list"
            className="pxl-autocomplete__search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCreateError(null);
            }}
            placeholder={selected?.label ?? String(placeholder)}
            disabled={isDisabled}
          />
        ) : (
          <div
            ref={valueRef}
            {...comboboxAria}
            tabIndex={isDisabled ? -1 : 0}
            className="pxl-autocomplete__value"
            data-placeholder={!selected}
          >
            {selected ? selected.label : placeholder}
          </div>
        )}
        <span className="pxl-autocomplete__icons">
          {isOpen && isSearchable ? (
            /* Open = searching: the right slot is an `x` reset (clears the query
               and refocuses the search input), NOT a search magnifier — the
               field is already in search mode, so a search icon is redundant.
               Same `x` glyph as Input's search-clear. */
            <span
              role="button"
              tabIndex={-1}
              className="pxl-autocomplete__clear"
              onClick={(e) => {
                e.stopPropagation();
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Reset search"
            >
              <X size={16} aria-hidden="true" />
            </span>
          ) : (
            <>
              {isClearable && selected && !isDisabled && (
                <span
                  role="button"
                  tabIndex={-1}
                  className="pxl-autocomplete__clear"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(null);
                  }}
                  aria-label="Clear"
                >
                  <X size={14} aria-hidden="true" />
                </span>
              )}
              <ChevronDown size={16} aria-hidden="true" className="pxl-autocomplete__icon" />
            </>
          )}
        </span>
      </div>

      {isOpen &&
        createPortal(
          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            className="pxl-autocomplete__menu"
            data-drop={dropUp ? 'up' : 'down'}
            style={menuStyle}
          >
            {filtered.length === 0 && !canCreate ? (
              <div className="pxl-autocomplete__empty">{emptyText}</div>
            ) : (
              filtered.map((option, index) => {
                const isSelected = option.value === value;
                const isActive = index === highlighted;
                const row = (
                  <button
                    key={option.value}
                    id={optionId(index)}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={isSelected}
                    className="pxl-autocomplete__option"
                    data-active={isSelected}
                    disabled={option.isDisabled}
                    onMouseEnter={() => setHighlighted(index)}
                    onClick={() => select(option)}
                    /* Keyboard-highlighted row (the aria-activedescendant target)
                     gets the same hover tint, unless it is already the selected
                     row, which carries its own stronger selected fill. */
                    style={
                      isActive && !isSelected
                        ? { background: 'var(--pxl-interactive-hover-bg)' }
                        : undefined
                    }
                  >
                    {option.label}
                    {option.description && (
                      <span className="pxl-autocomplete__option-caption">{option.description}</span>
                    )}
                  </button>
                );
                if (!option.dividerAfter || query.trim()) return row;
                return (
                  <Fragment key={option.value}>
                    {row}
                    <div className="pxl-autocomplete__divider" aria-hidden="true" />
                  </Fragment>
                );
              })
            )}
            {canCreate && (
              <>
                <button
                  id={optionId(createIndex)}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={false}
                  className="pxl-autocomplete__option"
                  disabled={creating}
                  onMouseEnter={() => setHighlighted(createIndex)}
                  onClick={() => void create()}
                  style={highlighted === createIndex ? { background: 'var(--pxl-interactive-hover-bg)' } : undefined}
                >
                  {creating ? 'Adding…' : createLabel(typed)}
                </button>
                {createError && <div className="pxl-autocomplete__empty">{createError}</div>}
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
