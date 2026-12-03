'use client';

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from './icons';
import { Button } from './Button';
import type { AutocompleteOption } from './Autocomplete';

export interface AutocompleteMultipleProps {
  options: AutocompleteOption[];
  /** The value the field shows (e.g. the row's current item). */
  value: string | null;
  /** Called with the ticked values when the footer button is pressed. */
  onConfirm: (values: string[]) => void;
  placeholder?: ReactNode;
  /** The footer button's label; gets the count once something is ticked. */
  confirmLabel?: (count: number) => string;
  isInvalid?: boolean;
  isDisabled?: boolean;
  isFullWidth?: boolean;
  emptyText?: string;
  'aria-label'?: string;
  id?: string;
}

/**
 * Autocomplete with several choices at once (Pixel 3 `MpAutocomplete` in its
 * checkbox mode): the same field and menu as `Autocomplete` (search typed in
 * the field, one row per option with its caption), each row with a checkbox,
 * and a footer button that confirms the ticked rows. Closing without
 * confirming changes nothing.
 */
export function AutocompleteMultiple({
  options,
  value,
  onConfirm,
  placeholder = 'Select an option',
  confirmLabel = (n) => (n > 0 ? `Select ${n}` : 'Select'),
  isInvalid = false,
  isDisabled = false,
  isFullWidth = true,
  emptyText = 'No results found',
  'aria-label': ariaLabel,
  id,
}: AutocompleteMultipleProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [query, setQuery] = useState('');
  const [ticked, setTicked] = useState<string[]>([]);
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const valueRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const selected = options.find((o) => o.value === value) ?? null;
  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => `${o.label} ${o.description ?? ''}`.toLowerCase().includes(q))
    : options;

  const positionMenu = useCallback(() => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const up = spaceBelow < 340 && rect.top > spaceBelow;
    setDropUp(up);
    setMenuStyle({
      position: 'fixed',
      left: rect.left,
      // Room for a checkbox, a name and its caption.
      width: Math.max(rect.width, 288),
      right: 'auto',
      ...(up
        ? { bottom: window.innerHeight - rect.top + 4, top: 'auto' }
        : { top: rect.bottom + 4, bottom: 'auto' }),
    });
  }, []);

  function open() {
    if (isDisabled) return;
    positionMenu();
    setTicked(value ? [value] : []);
    setQuery('');
    setHighlighted(0);
    setIsOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function close(refocus = false) {
    setIsOpen(false);
    setQuery('');
    setTicked([]);
    if (refocus) requestAnimationFrame(() => valueRef.current?.focus());
  }

  function toggle(v: string) {
    setTicked((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));
  }

  function confirm() {
    if (ticked.length > 0) onConfirm(ticked);
    close(true);
  }

  useEffect(() => {
    if (!isOpen) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (wrapperRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }
    const reposition = () => positionMenu();
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [isOpen, positionMenu]);

  useEffect(() => {
    if (!isOpen) return;
    menuRef.current?.querySelector<HTMLElement>(`#${CSS.escape(optionId(highlighted))}`)?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlighted, isOpen]);

  function handleKeyDown(e: KeyboardEvent) {
    if (isDisabled) return;
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
      return;
    }
    const count = filtered.length;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (count) setHighlighted((h) => (h + 1) % count);
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (count) setHighlighted((h) => (h - 1 + count) % count);
        break;
      case ' ':
      case 'Enter': {
        // Enter ticks the row; Ctrl/Cmd+Enter confirms.
        if (e.key === ' ' && query) return; // a space inside the search
        e.preventDefault();
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          confirm();
          break;
        }
        const option = filtered[highlighted];
        if (option && !option.isDisabled) toggle(option.value);
        break;
      }
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close(true);
        break;
      case 'Tab':
        if (!menuRef.current?.contains(e.target as Node)) close();
        break;
    }
  }

  const comboboxAria = {
    id,
    role: 'combobox' as const,
    'aria-label': ariaLabel,
    'aria-expanded': isOpen,
    'aria-controls': isOpen ? listboxId : undefined,
    'aria-activedescendant': isOpen && filtered.length ? optionId(highlighted) : undefined,
    'aria-haspopup': 'listbox' as const,
    'aria-invalid': isInvalid || undefined,
    'aria-disabled': isDisabled || undefined,
  };

  return (
    <div
      ref={wrapperRef}
      className={['pxl-autocomplete', isFullWidth && 'pxl-autocomplete--full'].filter(Boolean).join(' ')}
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
        {isOpen ? (
          <input
            ref={inputRef}
            {...comboboxAria}
            aria-autocomplete="list"
            className="pxl-autocomplete__search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlighted(0);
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
            title={selected?.label}
          >
            {selected ? selected.label : placeholder}
          </div>
        )}
        <span className="pxl-autocomplete__icons">
          {isOpen ? (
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
            <ChevronDown size={16} aria-hidden="true" className="pxl-autocomplete__icon" />
          )}
        </span>
      </div>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            className="pxl-autocomplete__menu pxl-autocomplete__menu--multiple"
            data-drop={dropUp ? 'up' : 'down'}
            style={menuStyle}
            onKeyDown={handleKeyDown}
          >
            <div id={listboxId} role="listbox" aria-multiselectable="true" className="pxl-autocomplete__list">
              {filtered.length === 0 ? (
                <div className="pxl-autocomplete__empty">{emptyText}</div>
              ) : (
                filtered.map((option, index) => {
                  const isTicked = ticked.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      id={optionId(index)}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={isTicked}
                      className="pxl-autocomplete__option pxl-autocomplete__option--check"
                      disabled={option.isDisabled}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHighlighted(index)}
                      onClick={() => toggle(option.value)}
                      style={index === highlighted ? { background: 'var(--pxl-interactive-hover-bg)' } : undefined}
                    >
                      {/* The checkbox's look; the row itself is the option. */}
                      <span className="pxl-checkbox__control" data-checked={isTicked || undefined} aria-hidden="true">
                        {isTicked && <Check size={12} aria-hidden="true" />}
                      </span>
                      <span style={{ minWidth: 0 }}>
                        {option.label}
                        {option.description && (
                          <span className="pxl-autocomplete__option-caption">{option.description}</span>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            <div className="pxl-autocomplete__footer">
              <Button type="button" variant="textLink" onClick={confirm} isDisabled={ticked.length === 0}>
                {confirmLabel(ticked.length)}
              </Button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
