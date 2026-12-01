'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Autocomplete, type AutocompleteOption } from '../Autocomplete';
import { Input } from '../Input';

/*
 * The index page's filter bar (docs/patterns/ErpFilterBar.md,
 * index-page-format.md): quick filters on the left (max 2), icon buttons and
 * the search field on the right. URL-backed fields keep the server page as the
 * one place that filters.
 */

/*
 * One row (owner, 2026-12-01): the quick filters sit side by side at a fixed
 * width (patterns.css `.pxl-filterbar`), never stacked; icon buttons in the
 * bar are ghost. It only wraps when the stage is too narrow for one row.
 */
export function FilterBar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="pxl-filterbar">
      <div className="pxl-filterbar__group">{left}</div>
      <div className="pxl-filterbar__group">{right}</div>
    </div>
  );
}

/** Write `next` into the URL (empty string removes the param) and go back to page 1. */
function useUrlParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const push = (next: Record<string, string>) => {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === '') sp.delete(k);
      else sp.set(k, v);
    }
    sp.delete('page');
    const qs = sp.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return { params, push };
}

/**
 * The search field (rule/search-input-variant), synced to `?{param}=`. Follows
 * the URL when something else clears it ("Clear all filters"), but never
 * fights the user while they type (the URL lags the field).
 */
export function UrlSearchInput({ param = 'q', label }: { param?: string; label: string }) {
  const { params, push } = useUrlParams();
  const urlValue = params.get(param) ?? '';
  const [value, setValue] = useState(urlValue);
  const [prevUrl, setPrevUrl] = useState(urlValue);
  const [ownClear, setOwnClear] = useState(false);

  if (urlValue !== prevUrl) {
    setPrevUrl(urlValue);
    if (urlValue !== '') setOwnClear(false);
    else if (ownClear) setOwnClear(false);
    else setValue('');
  }

  const set = (v: string) => {
    setValue(v);
    if (v === '') setOwnClear(true);
    push({ [param]: v });
  };

  return (
    <Input
      variant="search"
      value={value}
      onChange={(e) => set(e.target.value)}
      onClear={() => set('')}
      aria-label={label}
      style={{ minWidth: 240, maxWidth: 320 }}
    />
  );
}

/**
 * A quick filter synced to `?{param}=`: placeholder = the filter name, real
 * values only (no "All …"), clearable back to show-all (ErpFilterBar.md).
 */
export function UrlFilterSelect({
  param,
  placeholder,
  options,
  isSearchable = true,
}: {
  param: string;
  placeholder: string;
  options: AutocompleteOption[];
  isSearchable?: boolean;
}) {
  const { params, push } = useUrlParams();
  return (
    <Autocomplete
      placeholder={placeholder}
      value={params.get(param)}
      onChange={(v) => push({ [param]: v ?? '' })}
      isSearchable={isSearchable}
      isClearable
      options={options}
    />
  );
}
