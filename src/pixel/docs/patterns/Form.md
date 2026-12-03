# Form

**Pixel components**: `FormControl`, `Input`, `Textarea`, `Select`, `Autocomplete`, `Checkbox`, `Radio`, `Toggle`, `InputTag`, `SegmentedControl`, `Button`, `ButtonGroup` — all from `@/components/pixel`.
**Purpose**: Standard layout and field anatomy for create/edit forms in this React app.

> ⚠️ There is no custom `Form` component. Forms are **composed** from the Pixel
> React form primitives following the rules below. If a reusable form wrapper is
> built later, document it here.

This is a **React 19 + TSX** repo. Import every field from `@/components/pixel`,
use camelCase props (`isInvalid`, `isFullWidth`, `isRequired`, `isClearable`),
and drive controlled fields with `value` + `onChange`. Never use raw
`<input>/<select>/<textarea>/<button>` (`rule/token-no-raw-html`).

---

## Layout rules

| Rule          | Value                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Form width    | **6 of the stage's 12 columns** (owner, 2026-11-11): `max-width: var(--form-max-width)` = half the container less half the 24px gutter. **Below 1180px the whole width** (never 6 columns on a narrow screen); **from 1920px (very wide screens only), 4 of the 12 columns** (owner, 2026-12-03: forms got too wide on very wide screens). Applies to every form and every single-column detail view (agent details). A form beside a preview (widget pages) takes the left 6 columns. Fields must not exceed the form. |
| Column gap    | `--pxl`/`--mp` spacing token between fields on the same row                                                                                                                                                                                                                                                                                                                                 |
| Row gap       | `20px` (`var(--mp-spacing-5)`) between stacked fields — the standard vertical rhythm for every form / filter drawer (`rule/form-field-gap-20`). Stack fields in one flex column with `gap: var(--space-5)`; extra fields (e.g. an org picker) go **inside** that column, never appended as a sibling                                                                                        |
| Stage padding | `24px` (`var(--mp-spacing-6)`)                                                                                                                                                                                                                                                                                                                                                              |
| Action group  | Always **last**, right-aligned, in a `<ButtonGroup footer>`; primary + ghost `Cancel` (see [Button.md](Button.md)). Both are always rendered (`rule/form-actions-always-present`)                                                                                                                                                                                                           |
| Page title    | Set via the app's navigation/title mechanism on mount                                                                                                                                                                                                                                                                                                                                       |

### Field widths

Within the form, **the default is to stack every field vertically** (20px
between rows). Fields are placed side-by-side **only when explicitly requested** —
never auto-paired.

- **Full-width**: text inputs, textareas, tag inputs, and multi-toggle lists —
  pass `isFullWidth`.
- **Constrained**: a `Select` / `Autocomplete` renders on **its own row**, not
  stretched full-width. Do not pair two selects on one row unless asked.

### Character counters

- A **name** input has a **60-char counter** (`n/60`); a **description** textarea
  has a **250-char counter** (`n/250`). The counter is rendered by `FormControl`
  via `maxLength` + `valueLength`, shown top-right on the label row
  (`rule/input-char-counter`). Cap the field with the native `maxLength` attribute
  too.

### Sizing

- Every form control is **`size="md"`** — which is the **default** on all Pixel
  fields (`Input`, `Textarea`, `Select` and `SegmentedControl` all ship md-only or
  default to md). Never set `size="sm"` on a form field (`rule/form-size-md-only`).

### Toggle field

- A single toggle is **`Toggle` on the LEFT, label on the RIGHT**, left-aligned,
  using the built-in gap — not spread space-between across the form width
  (`rule/form-toggle-inline`). Pass the label via the `label` prop.

### Multi-toggle list (Sources / Output / …)

When a field is "pick any of these", render a **plain list of `Toggle` rows** —
NOT a bordered box: each row is one `Toggle` with its `label`, rows separated by a
`border-bottom` only (no outer border, radius, or fill). An inline `+ Add …`
action sits as the last row, styled as a text link (`TextLink`).

---

## Field anatomy

Every field that needs a label, help text, or validation is wrapped in
`FormControl`. Unlike the Vue version, `FormControl` owns the label, required
marker, help/error text, and character counter as **props** — you do not render
separate `FormLabel` / `FormErrorMessage` children.

```tsx
import { FormControl, Input } from '@/components/pixel';

<FormControl
  label="Email"
  htmlFor="email"
  isRequired
  isInvalid={isInvalid}
  errorMessage="You must fill in email"
>
  <Input
    id="email"
    type="email"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    isInvalid={isInvalid}
    isFullWidth
  />
</FormControl>;
```

**Rules**

- Wrap any field that needs validation or error messaging in `FormControl`.
- `errorMessage` only renders when `isInvalid` is `true`; otherwise `helpText`
  shows. Mirror `isInvalid` onto the field itself so its border turns red.
- **No placeholder as a label, hint, or example** (`rule/input-no-placeholder`).
  Label the field with `FormControl`'s `label` and leave the control empty.
- Keep label, help text, and error close to the field.

---

## Error messages — inline, never toast

Validation and field errors render **inline** via `FormControl`'s `errorMessage`
(+ `isInvalid`), directly below the field — never in a toast
(`rule/form-errors-inline`, `rule/field-invalid-caption`). Toast is for success /
neutral info and system/async failures the user can't fix at a field
(`rule/toast-success-only`).

Copy follows the UXW library (`rule/copy-uxw-library`). Rules: keep the message
close to the field; make it actionable; name the field to fix; sentence case;
short; no technical/internal terms; no vague copy (`Invalid`, `Required`,
`Error`, `Something went wrong`).

Fallback copy patterns (confirm with UXW before shipping production copy):

| Case                       | Pattern                                     | Example                               |
| -------------------------- | ------------------------------------------- | ------------------------------------- |
| Required select            | `You must select {field}`                   | `You must select workspace`           |
| Required text/input        | `You must fill in {field}`                  | `You must fill in server name`        |
| Required at least one item | `You must select at least one {object}`     | `You must select at least one skill`  |
| Cross-field rule           | `{Field A} and {field B} must be different` | `Source and target must be different` |
| Limit exceeded             | `{Object} cannot exceed {limit}`            | `Name cannot exceed 60 characters`    |

---

## Field type → Pixel component

| UI need                      | Component                     | Notes                                                                      |
| ---------------------------- | ----------------------------- | -------------------------------------------------------------------------- |
| Text input                   | `Input` in `FormControl`      | Controlled `value`/`onChange`. `isInvalid`, `isFullWidth`                  |
| Multi-line text              | `Textarea` in `FormControl`   | Pairs with `maxLength`/`valueLength` for the counter                       |
| Dropdown, **static** options | `Select`                      | `options={[{ value, label }]}`, `placeholder`. Not typeable                |
| Dropdown, **type-to-filter** | `Autocomplete`                | `options`, `value`, `onChange`, `isSearchable`, `isClearable`              |
| Multi-value / tag entry      | `InputTag`                    | `value: string[]`, `onChange(string[])` (`rule/select-multi-inputtag`)     |
| Checkbox / radio / toggle    | `Checkbox`, `Radio`, `Toggle` | Label via the `label` prop; gap is built in (`rule/checkbox-gap-built-in`) |
| Segmented choice             | `SegmentedControl`            | `name`, `options`, `value`, `onChange`                                     |

> **Dropdowns:** this React repo has a first-class `Select`. Use **`Select`** for a
> fixed list of options, or **`Autocomplete`** when the user should type to filter
> (`rule/select-pixel-component`). The ONLY banned thing is a **raw native
> `<select>`** or a hand-rolled `<div>` fake select (`rule/token-no-raw-html`) —
> do not reach for those to "get native behavior".

---

## Every field has a focus/active state

Any typeable/selectable control — `Input`, `Textarea`, `Select`, `Autocomplete`,
`InputTag` — MUST show a visible focus/active state. The canonical treatment is
the **neutral bold border + neutral ring**, driven by the `--pxl-focus-ring-color`
decision token (`rule/select-active-neutral`). The Pixel React components already
ship this via `pixel-library.css` — **do not** re-style focus per component, and
never fall back to a native `<select>` to "get native focus".

Interactive controls also meet the **36px minimum** target
(`rule/control-36px-floor`) — the md size satisfies this.

---

## Checkbox / radio / toggle label gap & alignment

`Checkbox` / `Radio` / `Toggle` **render their own control-to-label gap
internally**. Put the label in the component via the `label` prop (and optional
`description`) — do NOT add a sibling `<span>` with extra `gap`/margin, which
doubles the spacing (`rule/checkbox-gap-built-in`).

- When a checkbox/radio label wraps to more than one line (or is a title +
  `description`), the box aligns to the **top**, level with the first line
  (`rule/checkbox-multiline-top`) — the component's `data-has-description` handles
  this.
- Anything revealed **below** a checkbox/radio (a dependent field, an "Add …"
  action) lines up with the **label text, not the control**.

---

## Select (static options)

`Select` renders a fixed option list. Controlled with the native `value`/`onChange`
contract; options come from `options={[{ value, label }]}`; use `placeholder` for
the empty-state prompt (not as a label).

```tsx
import { Select } from '@/components/pixel';

<Select
  id="status"
  placeholder="Status"
  value={status}
  onChange={(e) => setStatus(e.target.value)}
  options={[
    { value: 'open', label: 'Open' },
    { value: 'closed', label: 'Closed' },
  ]}
/>;
```

## Autocomplete (type-to-filter)

Use `Autocomplete` when the user should type to narrow a long list. It draws its
own in-DOM popover menu (not the OS list) and follows the ARIA combobox pattern.

```tsx
import { Autocomplete } from '@/components/pixel';

<Autocomplete
  value={value} // string | null
  onChange={setValue} // (value: string | null) => void
  isSearchable
  isClearable
  placeholder="Select a model"
  options={[
    { value: 'gpt', label: 'GPT' },
    { value: 'claude', label: 'Claude' },
  ]}
/>;
```

The currently-selected option renders with the built-in selected fill (the
`data-active` row) — do not hand-roll option buttons that only tint text.

---

## Full form-page example

```tsx
import {
  FormControl,
  Input,
  Textarea,
  Select,
  Toggle,
  Button,
  ButtonGroup,
} from '@/components/pixel';

export function CreateThingForm() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [nameError, setNameError] = useState<string>();

  return (
    <div style={{ padding: 'var(--mp-spacing-6)' }}>
      <form
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--mp-spacing-5)', // 20px row gap
          maxWidth: 'var(--form-max-width)',
        }}
      >
        <FormControl
          label="Name"
          htmlFor="name"
          isRequired
          maxLength={60}
          valueLength={name.length}
          isInvalid={Boolean(nameError)}
          errorMessage={nameError}
        >
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            isInvalid={Boolean(nameError)}
            isFullWidth
          />
        </FormControl>

        <FormControl
          label="Description"
          htmlFor="description"
          maxLength={250}
          valueLength={description.length}
        >
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={250}
            isFullWidth
          />
        </FormControl>

        {/* Static dropdown — Select (not typeable). Autocomplete for type-to-filter. */}
        <FormControl label="Status" htmlFor="status">
          <Select
            id="status"
            placeholder="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'closed', label: 'Closed' },
            ]}
          />
        </FormControl>

        {/* Toggle field: control LEFT, label RIGHT (rule/form-toggle-inline) */}
        <Toggle label="Enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />

        {/* Action group — always last, always both buttons (rule/form-actions-always-present) */}
        <ButtonGroup footer>
          <Button variant="ghost">Cancel</Button>
          <Button variant="primary">Save</Button>
        </ButtonGroup>
      </form>
    </div>
  );
}
```

- Edit-form primary reads **"Save changes"**; create-form primary reads **"Save"**
  (`rule/form-edit-save-changes`).
- Keep action buttons **clickable**; on an invalid submit, set `isInvalid` +
  `errorMessage` inline rather than disabling the button
  (`rule/btn-no-disabled-validation`, `rule/form-errors-inline`).

---

## Related

- [ErpFilterBar.md](ErpFilterBar.md) — filter-bar layout (search + Select/InputTag)
- [Button.md](Button.md) — footer action group, variants
- [../design/RULES.md](../design/RULES.md) — canonical `rule/*` registry
