'use client';

import { useState, type KeyboardEvent } from 'react';
import { X } from './icons';
import { Tag } from './Tag';

export interface InputTagProps {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  isDisabled?: boolean;
  isInvalid?: boolean;
  className?: string;
  /** The text field's id, so a `FormControl` label (`htmlFor`) names it. */
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  /** `md` draws each entry as a Pixel `Tag` at its normal size; `sm` (default) the compact chip. */
  tagSize?: 'sm' | 'md';
}

/**
 * React port of Pixel 3's `MpInputTag`
 * (`@mekari/pixel3-theme/src/recipes/input-tag.ts`, `_nextTheme` branch),
 * free-text entry only. The real recipe also supports an autocomplete
 * suggestion dropdown (`content`/`suggestionWrapper`/`addButton`/etc
 * slots) — out of scope here, same trimming rationale as `Badge`/`Timeline`;
 * this covers type-to-add + remove, not suggestion-driven entry.
 */
export function InputTag({
  value,
  onChange,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  placeholder: _placeholder,
  isDisabled = false,
  isInvalid = false,
  className,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  tagSize = 'sm',
}: InputTagProps) {
  const [draft, setDraft] = useState('');

  function commitDraft() {
    const trimmed = draft.trim();
    if (trimmed && !value.includes(trimmed)) onChange([...value, trimmed]);
    setDraft('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitDraft();
    } else if (e.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div
      className={['pxl-input-tag', className].filter(Boolean).join(' ')}
      data-invalid={isInvalid}
      data-disabled={isDisabled}
      data-tag-size={tagSize}
    >
      {value.map((tag) =>
        tagSize === 'md' ? (
          <Tag
            key={tag}
            size="md"
            closeLabel={`Remove ${tag}`}
            onClose={isDisabled ? undefined : () => onChange(value.filter((t) => t !== tag))}
          >
            {tag}
          </Tag>
        ) : (
          <span key={tag} className="pxl-input-tag__chip">
            {tag}
            {!isDisabled && (
              <button
                type="button"
                className="pxl-input-tag__chip-remove"
                onClick={() => onChange(value.filter((t) => t !== tag))}
                aria-label={`Remove ${tag}`}
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </span>
        ),
      )}
      <input
        id={id}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={isInvalid || undefined}
        className="pxl-input-tag__input"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={commitDraft}
        disabled={isDisabled}
        // No placeholder in text fields (owner rule, 2026-12-03).
        placeholder={undefined}
      />
    </div>
  );
}
