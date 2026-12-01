# Filter bar

**Pixel components**: `Input` (`variant="search"`), `Select`, `Autocomplete`, `InputTag`, `Button` — all from `@/components/pixel`.
**Purpose**: Layout container for filter controls above index / list pages.

> ⚠️ There is no `FilterBar` component in the Pixel React library. A filter bar is
> a **composed** layout — a flex row of Pixel fields. Do not hand-roll or import a
> filter widget (`rule/pixel-lib-only`); if a needed control has no Pixel
> component, STOP and ask.

This is a **React 19 + TSX** repo. Everything imports from `@/components/pixel`,
uses camelCase props, and drives controlled fields with `value` + `onChange`.
Never use a raw `<input>/<select>/<button>` (`rule/token-no-raw-html`).

---

## Layout

A filter bar is a flexbox row: `display: flex`, `align-items: center`, `gap`
(`var(--mp-spacing-3)`), with a `var(--mp-spacing-5)` margin below it before the
list/table. Left group holds search + quick filters; push a trailing create
button to the right with `margin-left: auto`.

```tsx
<div style={{ display: 'flex', alignItems: 'center', gap: 'var(--mp-spacing-3)' }}>
  {/* search + quick filters here; create button gets marginLeft: 'auto' */}
</div>
```

> ⚠️ Watch the flexbox `min-width: 0` trap (see `UI_STANDARDS.md`) if a filter
> field needs to shrink inside the row.

---

## Search field

A search field is **`Input variant="search"`** (`rule/search-input-variant`). The
search variant ships a leading search icon and is **always clearable** — it shows
the `(×)` clear button automatically when it has a value; wire `onClear` to reset
the search string. Do **not** hand-roll a search box with a raw `<input>` + your
own SVG + clear button.

```tsx
import { Input } from '@/components/pixel';

<Input
  variant="search"
  value={search}
  onChange={(e) => setSearch(e.target.value)}
  onClear={() => setSearch('')}
  aria-label="Search"
  style={{ minWidth: 240, maxWidth: 320 }}
/>;
```

- Clicking the built-in `(×)` resets **only** the search value, not the other
  filters.
- The clear button is only rendered when `value` is non-empty (built in).
- Label the field with an `aria-label` — no placeholder-as-label
  (`rule/input-no-placeholder`).

---

## Quick filters (dropdowns)

Use **`Select`** for a fixed list of filter values, or **`Autocomplete`** when the
list is long enough to warrant type-to-filter (`rule/select-pixel-component`).
Both draw their own in-DOM popover menu. The only banned thing is a raw native
`<select>` / hand-rolled fake select (`rule/token-no-raw-html`).

A quick filter defaults to **show-all**, and show-all is **not** an option in the
list:

1. **Placeholder = the filter name** (`Status`, `Category`) — NOT "All status".
   Shown while nothing is selected (which means show-all).
2. **Options are the real values only** (`Open`, `Closed`, …). There is **no "All
   status" entry** in the list.
3. Default value is `''` (`Select`) or `null` (`Autocomplete`) = show all; the
   filter function treats empty as "no filter".
4. Selecting a value filters the list. With `Autocomplete`, pass `isClearable` so
   the user can reset to show-all; `Select`'s placeholder option covers the empty
   state.

```tsx
import { Select } from '@/components/pixel';

const [status, setStatus] = useState(''); // '' = show all

<Select
  placeholder="Status"
  value={status}
  onChange={(e) => setStatus(e.target.value)}
  options={[
    { value: 'open', label: 'Open' }, // real values only — no "All status"
    { value: 'closed', label: 'Closed' },
  ]}
/>;
```

Type-to-filter variant:

```tsx
import { Autocomplete } from '@/components/pixel';

const [model, setModel] = useState<string | null>(null); // null = show all

<Autocomplete
  placeholder="Model"
  value={model}
  onChange={setModel}
  isSearchable
  isClearable
  options={modelOptions}
/>;
```

> **Max 2 quick filters per page.** When generating a filter bar, **always ask the
> user: which quick filters (max 2), and what options does each have?**

The active/open state of any select shows the **neutral bold border + neutral
ring** (`--pxl-focus-ring-color`, `rule/select-active-neutral`) — shipped by the
component, don't re-style it.

---

## Multi-value filters

When a filter accepts several values at once (e.g. tags, multiple labels), use
**`InputTag`** (`rule/select-multi-inputtag`) — never hand-rolled toggle chips.

```tsx
import { InputTag } from '@/components/pixel';

<InputTag value={tags} onChange={setTags} placeholder="Add tag" />;
```

---

## Create button

A trailing create button is `variant="primary"`, pushed right with
`margin-left: auto`. A create button is the one button that carries a `leftIcon`
(the Pixel `add` glyph) and reads **"New <noun>"** (`rule/copy-add-noun-only`,
`rule/btn-icon-add-only`). Buttons hug their content — no `isFullWidth`
(`rule/btn-no-full-width`).

```tsx
import { Button, Icon } from '@/components/pixel';

<Button variant="primary" leftIcon={<Icon name="add" />} style={{ marginLeft: 'auto' }}>
  New server
</Button>;
```

---

## Verbal shorthand

Map the user's words to controls in the flex row. **Do not create a new component.**

| User says                  | What to put in the row                                                            |
| -------------------------- | --------------------------------------------------------------------------------- |
| "search only"              | `Input variant="search"` (`onClear` resets search)                                |
| "add status filter"        | + `Select` (placeholder = filter name, real values only) after search             |
| "add a searchable filter"  | + `Autocomplete` (`isSearchable`, `isClearable`) after search                     |
| "add a tag / multi filter" | + `InputTag`                                                                      |
| "add create button"        | + `Button variant="primary"` with `leftIcon` (add glyph) and `marginLeft: 'auto'` |
| "hide the create button"   | Remove the `Button`                                                               |
| "search and create only"   | `Input variant="search"` + `Button` with `marginLeft: 'auto'`, no selects         |

---

## Full example — search + status filter + create

```tsx
import { Input, Select, Button, Icon } from '@/components/pixel';

export function ServersFilterBar({ search, setSearch, status, setStatus }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--mp-spacing-3)',
        marginBottom: 'var(--mp-spacing-5)',
      }}
    >
      <Input
        variant="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onClear={() => setSearch('')}
        aria-label="Search servers"
        style={{ minWidth: 240, maxWidth: 320 }}
      />

      {/* Quick filter — Select (static) or Autocomplete (type-to-filter),
          NEVER a raw native <select> (rule/select-pixel-component) */}
      <Select
        placeholder="Status"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        options={[
          { value: 'active', label: 'Active' },
          { value: 'disabled', label: 'Disabled' },
        ]}
      />

      <Button variant="primary" leftIcon={<Icon name="add" />} style={{ marginLeft: 'auto' }}>
        New server
      </Button>
    </div>
  );
}
```

---

## Related

- [Form.md](Form.md) — field anatomy, `FormControl`, inline errors
- [Button.md](Button.md) — create button, variants
- [../design/RULES.md](../design/RULES.md) — canonical `rule/*` registry
