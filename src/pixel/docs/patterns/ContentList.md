# ContentList

A **labelled, read-only field** — a caption (label) paired with its value. It is
the repeating unit of any key/value display across the app (detail summaries,
drawers, preview panels, settings read views).

> **No dedicated Pixel component.** The React Pixel library
> (`src/components/pixel/`) does **not** ship a `ContentList`. Express it as a
> consistent key/value layout built from **`Text`** (`@/components/pixel`) plus a
> small amount of flex/grid layout — using the same metrics everywhere so every
> key/value pair reads identically (`rule/content-list-consistent`). If this
> pattern shows up on more than a couple of pages, extract it into one small local
> component (e.g. `src/components/patterns/ContentList.tsx`) so the metrics live in
> one place — do not hand-roll a different row per page.

---

## Anatomy & rules (vertical — default)

```
┌──────────────────────────┐
│ Label            (12px)   │  ← secondary color caption
│ Value            (14px)   │  ← default color body
└──────────────────────────┘
   ▲ padding 8px top & bottom, NO gap between label and value
```

| Part                           | Value                                                                                                    |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Field padding                  | `var(--mp-spacing-2)` (8px) top & bottom — the field's own spacing, **never** a flex `gap` on the parent |
| Label → value gap              | **0** — the label sits directly on top of the value                                                      |
| Label                          | `Text size="label"` (12px caption), secondary color — omit for a value-only field                        |
| Value                          | `Text size="body"` (14px), default color — empty renders as `—`                                          |
| Between two fields in a column | **no gap** — the 8px top+bottom padding of adjacent fields provides the rhythm (≈16px)                   |

All colors and spacing come from tokens (`rule/token-no-hardcoded-color`,
`rule/token-no-hardcoded-spacing`); `Text` carries the type sizes so you never
hardcode font sizes (`rule/type-14-default`).

```tsx
import { Text } from '@/components/pixel';

interface ContentListProps {
  label?: string;
  value?: React.ReactNode; // string/number, or rich content (link, badge, lines)
  horizontal?: boolean;
}

function ContentList({ label, value, horizontal = false }: ContentListProps) {
  const isEmpty = value === undefined || value === null || value === '';
  const content = isEmpty ? '—' : value;

  if (horizontal) {
    return (
      <div
        style={{
          display: 'flex',
          gap: 'var(--mp-spacing-6)', // 24px
          paddingTop: 'var(--mp-spacing-2)', // 8px
          paddingBottom: 'var(--mp-spacing-2)',
        }}
      >
        {label && (
          <Text size="body" style={{ minWidth: 184, color: 'var(--mp-colors-text-secondary)' }}>
            {label}
          </Text>
        )}
        <Text size="body" style={{ flex: 1, color: 'var(--mp-colors-text-default)' }}>
          {content}
        </Text>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        paddingTop: 'var(--mp-spacing-2)', // 8px
        paddingBottom: 'var(--mp-spacing-2)',
      }}
    >
      {label && (
        <Text size="label" style={{ color: 'var(--mp-colors-text-secondary)' }}>
          {label}
        </Text>
      )}
      <Text size="body" style={{ color: 'var(--mp-colors-text-default)' }}>
        {content}
      </Text>
    </div>
  );
}
```

---

## Two layouts — vertical (default) & horizontal

Both keep the **8px top/bottom** field padding.

**Vertical (default)** — label stacked directly over the value (the anatomy
above): label `Text size="label"` / secondary color, value `Text size="body"` /
default color, **0 gap**.

**Horizontal** — label **left**, value **right**:

```
┌───────────────────────────────────────────────┐
│ Label (min 184px)   ⟵24px⟶   Value (fills rest) │
└───────────────────────────────────────────────┘
   ▲ padding 8px top & bottom
```

| Part              | Value                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| Label             | **left**, **min-width 184px**, `Text size="body"` (14px — **not** the 12px caption), secondary color |
| Gap label → value | **24px** (`var(--mp-spacing-6)`)                                                                     |
| Value             | fills the remaining width, `Text size="body"`, default color                                         |
| Field padding     | **8px** top & bottom (same as vertical)                                                              |

Do **not** hand-roll a horizontal key/value row with different metrics — pass
`horizontal` so key/value pairs stay aligned everywhere
(`rule/content-list-consistent`).

```tsx
<ContentList horizontal label="Payment terms" value="Net 30" />
```

---

## Props

| Prop         | Type              | Default | Description                                                      |
| ------------ | ----------------- | ------- | ---------------------------------------------------------------- |
| `label`      | `string`          | —       | Caption above (or left of) the value. Omit for value-only.       |
| `value`      | `React.ReactNode` | —       | Plain text, or rich content (a `TextLink`, `Badge`, multi-line). |
| `horizontal` | `boolean`         | `false` | Switch to the horizontal layout (label left, value right).       |

Passing rich content as `value` covers what the Vue slot did — no separate slot
prop is needed in React.

---

## Variants (by value type)

| Variant     | How                                                                             |
| ----------- | ------------------------------------------------------------------------------- |
| Plain text  | `<ContentList label="Company" value={company.name} />`                          |
| Empty       | omit `value` (or pass `''` / `null`) → renders `—`                              |
| Multi-line  | pass a fragment of `<Text size="body">` lines as `value`                        |
| Link        | pass a `TextLink` as `value` (`rule/...` link styling comes from the component) |
| Badge / tag | pass a `Badge` (semantic intent) or `Tag` as `value`                            |

```tsx
<ContentList label="Company" value={company.name} />

<ContentList
  label="Emails"
  value={
    <>
      {member.emails.map((e) => (
        <Text key={e} size="body">{e}</Text>
      ))}
    </>
  }
/>

<ContentList label="Owner" value={<TextLink href={ownerHref}>{owner.name}</TextLink>} />

<ContentList label="Status" value={<Badge intent="success">Active</Badge>} />
```

Use `TextLink` and `Badge` from `@/components/pixel` rather than a raw `<a>` or a
hand-colored span (`rule/pixel-lib-only`, `rule/badge-single-component`).

---

## Layout in a column grid

`ContentList` carries its own 8px top/bottom spacing, so the containing
column/grid sets **no row gap** (the field padding provides the rhythm):

```tsx
<div
  style={{
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 318px) repeat(3, minmax(0, 1fr))',
    columnGap: 'var(--mp-spacing-6)', // 24px between columns
    rowGap: 0,
  }}
>
  {/* each column is a flex column with no gap between fields */}
</div>
```

- **Column 1** is `318px` by default and shrinks proportionally when the container
  is tight (`minmax(0, 318px)`).
- **Columns 2…N** fill the remaining width **equally** (`1fr` each); the count
  follows how many columns the data needs.
- Never add a `rowGap` — adjacent fields' 8px padding is the row rhythm
  (`rule/token-no-hardcoded-spacing`, `rule/content-list-consistent`).
  </content>
