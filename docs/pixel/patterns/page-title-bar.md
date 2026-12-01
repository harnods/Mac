# Page Title Bar

The bar at the top of every page's content area, between the global app header
and the stage. It is **shared by every page type** (index, detail, form,
settings), so its dimensions and behaviour are defined **here once** — other page
formats reference this doc instead of re-specifying it.

> **Single source of truth.** When generating any page, refer to this doc for the
> title bar. It is the React **`PageTitle`** pattern
> (`src/components/pixel/patterns/PageTitle.tsx`), rendered into the `pageTitle`
> slot of **`BaseLayout`** (`src/components/pixel/patterns/BaseLayout.tsx`).

Import everything from the barrel:

```tsx
import { PageTitle, Button, ButtonGroup, Icon } from '@/components/pixel';
```

---

## Where it lives — the `BaseLayout` slot

`PageTitle` is never placed by hand; it fills the `pageTitle` slot of the shell.
The stage (page body) is `children`; header and sidebars are the other slots.

```tsx
<BaseLayout
  header={<HeaderBar /* … */ />}
  sidebarLevel1={<Sidebar /* … */ />}
  pageTitle={<PageTitle title="Sales orders" actions={/* … */} />}
>
  {/* stage content — the page body */}
</BaseLayout>
```

---

## Fixed dimensions — identical for every page

These are baked into `.pxl-pagetitle` in `pixel-library.css`; you do not restyle
them per page.

| Property         | Value                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| **Min height**   | **`72px`** (`min-height`), contents vertically centred                                                 |
| Background       | `var(--mp-colors-background-neutral-subtle)`                                                           |
| Padding          | `var(--mp-spacing-3) var(--mp-spacing-6)` (horizontal 24px)                                            |
| Layout           | flex row, `justify-content: space-between`, `align-items: center`, `gap: var(--mp-spacing-6)`          |
| Title (H1)       | `var(--mp-font-sizes-2xl)` (24px), `var(--mp-font-weights-semi-bold)`, `var(--mp-colors-text-default)` |
| Title line/track | `var(--pxl-type-h1-leading)` (36px, rule/type-scale) / `-0.2px`                                        |

The main block (breadcrumb + H1) is on the **left**; the actions cluster is on
the **right**. `.pxl-pagetitle__main` carries `min-width: 0` so a long title
truncates instead of shoving the actions off-screen
(`rule/token-no-hardcoded-spacing` — these are tokens, never literals).

Headings are always semibold at the role size (`rule/type-heading-semibold`),
never italic (`rule/type-no-italic`).

---

## The two variants

`PageTitle` has exactly two shapes, selected by whether you pass `breadcrumb`.

### A. Parent page — title with actions top-right

For index / list / landing pages: a plain H1 on the left, an actions cluster on
the right.

```tsx
<PageTitle
  title="Sales orders"
  actions={
    <ButtonGroup>
      <Button variant="secondary">Import</Button>
      <Button variant="primary" leftIcon={<Icon name="add" />}>
        New sales order
      </Button>
    </ButtonGroup>
  }
/>
```

- **Left**: the page title only (`<h1 className="pxl-pagetitle__heading">`, set by
  the component). No "this page lets you…" subtitle
  (`rule/no-page-description-subtitle`).
- **Right**: the **actions cluster** (see below). Keep bulk operations (export,
  column settings) out of here — those belong in the filter bar's own group.

### B. Child page — breadcrumb above the title

For detail, create and edit pages: a breadcrumb trail sits directly above the
H1, both vertically centred in the 72px bar. Pass a `breadcrumb` array; the last
entry is the current page and renders as non-clickable `aria-current="page"`.

```tsx
<PageTitle
  title="New sales order"
  breadcrumb={[
    { label: 'Sales orders', onClick: () => navigate('/sales-orders') },
    { label: 'New sales order' }, // current page — no onClick
  ]}
/>
```

- **Breadcrumb**: each earlier crumb is a text link
  (`var(--mp-colors-text-link)`, 14px) separated by a `/`; the component handles
  the separators, the current-page state, and the alignment. You do not hand-roll
  it or add `align-self` fixes — the flex-column `.pxl-pagetitle__main` already
  keeps it left-aligned above the title.
- **Title**: the standard H1 — `New [entity]` / `Edit [entity]` on forms
  (matches the parent's `New [entity]` button; edit form primary is "Save
  changes" per `rule/form-edit-save-changes`), or the record label on a detail
  page.
- **Right**: usually empty on a form — form actions live in a
  `<ButtonGroup footer>` at the bottom of the stage (`rule/btn-footer-group`),
  not in the title bar. A detail page may carry an actions cluster here (same
  rules as the parent variant).

> A `description` prop exists for a supporting line under the title, but the ERP
> standard is title → straight to content (`rule/no-page-description-subtitle`).
> Only use it for genuinely required context, never a "what this page does"
> blurb.

---

## The actions cluster — a `<ButtonGroup>`, secondary → primary

The right side of a parent (or detail) title bar is a **single `<ButtonGroup>`**,
not loose buttons.

- **Order matters — DOM order is secondary → primary**, so the primary sits
  right-most (closest to the edge the eye lands on).
- **Exactly one primary** per bar (`rule/btn-one-primary`). Two primaries read as
  no primary.
- The **create** button is the only one that carries a `leftIcon` — the Pixel
  `add` glyph — and reads **"New [entity]"**, never a literal "+"
  (`rule/copy-add-noun-only`, `rule/btn-icon-add-only`). Every other action is
  text-only.
- Secondary buttons read with a near-black label and bold neutral border
  (`rule/btn-secondary-black`) — the Enterprise look the library ships by
  default; do not restyle.
- Buttons are pill-rounded by default (`rule/btn-always-pill`,
  `--pxl-control-radius`), hug their content (`rule/btn-no-full-width`), and omit
  `size` (md is the default — `rule/btn-no-size-md`). No `size="sm"` here.

```tsx
// 0 actions
<PageTitle title="Dashboard" />

// 1 action (primary only)
<PageTitle
  title="Skills"
  actions={
    <ButtonGroup>
      <Button variant="primary" leftIcon={<Icon name="add" />}>New skill</Button>
    </ButtonGroup>
  }
/>

// 2 actions (secondary then primary)
<PageTitle
  title="MCP servers"
  actions={
    <ButtonGroup>
      <Button variant="secondary">Import</Button>
      <Button variant="primary" leftIcon={<Icon name="add" />}>New server</Button>
    </ButtonGroup>
  }
/>
```

**Icon-only actions** (e.g. a comment or activity-log button on a detail page)
each need an `aria-label` **and** a `Tooltip` naming the action
(`rule/btn-icon-tooltip`); a button that opens a menu must be a real `Popover`
(`rule/btn-dropdown-mppopover`), never a chevron that does nothing.

---

## Build checklist

- [ ] Rendered via the **`PageTitle`** pattern into `BaseLayout`'s `pageTitle`
      slot — never a hand-rolled bar (`rule/pixel-lib-only`).
- [ ] 72px min-height, `background-neutral-subtle`, 24px horizontal padding —
      all inherited from `.pxl-pagetitle`; do not override.
- [ ] Title = H1, 24px semibold (component-set); no page-description subtitle
      (`rule/no-page-description-subtitle`).
- [ ] **Parent**: right-side `<ButtonGroup>` — secondary → primary, exactly one
      primary (`rule/btn-one-primary`), create button carries the `add` glyph and
      reads "New [entity]" (`rule/copy-add-noun-only`).
- [ ] **Child**: pass `breadcrumb[]`, last entry current (no `onClick`); form
      actions go in a `<ButtonGroup footer>` at the bottom of the stage
      (`rule/btn-footer-group`), not the bar.
- [ ] Icon-only actions: `aria-label` + `Tooltip` (`rule/btn-icon-tooltip`);
      36px floor met (`rule/control-36px-floor`).
- [ ] Verified in both colour modes (`rule/verify-both-color-modes`).
