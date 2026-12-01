# Button

> **Source of truth: [`docs/design/RULES.md`](../design/RULES.md) `rule/btn-*`.**
> Every button is the Pixel React **`Button`** from `@/components/pixel`
> (`rule/btn-pixel-standard`, `rule/token-no-raw-html`). Never hand-roll a
> `<button>` or restyle one. The Enterprise governance overrides (secondary/ghost
> colors, always-pill default) already live in `pixel-library.css` via the
> `.pxl-btn--*` classes and `--pxl-*` decision tokens, so a plain `Button` is
> already correct — you do not add any per-call CSS.

```tsx
import { Button, ButtonGroup, Icon } from '@/components/pixel';
```

`Button` accepts a `variant`, a `size`, and the boolean flags below; it renders a
real `<button>` (or an `<a>` when `as="a"`, used by `variant="textLink"`).

---

## Props

`variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'tertiary' | 'textLink'`
(default `'primary'`)
`size?: 'sm' | 'md'` (default `'md'`)
`isDisabled?`, `isLoading?`, `isFullWidth?`, `isRounded?` (booleans)
`leftIcon?`, `rightIcon?` (`ReactNode`)
`children?`, plus native `<button>`/`<a>` attributes (`onClick`, `type`, `ref`, …).

Notes that differ from raw markup / upstream `MpButton`:

- **`isRounded` defaults to `true`** here — every ERP button is pill-rounded off
  the `--pxl-control-radius` token (`rule/btn-always-pill`). You almost never set
  it explicitly.
- **`leftIcon`/`rightIcon` take a `ReactNode`, not a name string.** Wrap a lucide
  glyph in the Pixel `Icon` (`rule/icon-pixel-library`):
  `leftIcon={<Icon><Plus /></Icon>}`.
- **`variant="danger"` ignores `leftIcon`/`rightIcon`** — danger is text-only,
  enforced in the component (`rule/btn-danger-no-icon`).
- **`isLoading`/`isDisabled`** set the underlying `disabled`; a spinner replaces
  the left icon while loading.

---

## Base shape

Every `Button` is:

- inline-flex, gap between icon and label;
- pill-rounded by default (`isRounded`, `--pxl-control-radius`);
- one control height (`size="md"`), the default everywhere except the one dense
  context below;
- icon-position-aware padding when exactly one side carries an icon.

Use `size="sm"` **only** in a bulk-action bar, where every button is
`variant="secondary"` (`rule/btn-sm-secondary-only`). A small button may carry a
`rightIcon` dropdown chevron only, never a `leftIcon` (`rule/btn-sm-dropdown-only`).

Do **not** write `size="md"` — it is the default (`rule/btn-no-size-md`).

---

## Primary button

The single main action of a screen, modal, or drawer. Exactly one per surface
(`rule/btn-one-primary`).

```tsx
<Button variant="primary" onClick={handleSave}>
  Save
</Button>
```

Create buttons are the one place a primary carries a leading icon — the Pixel
`add` glyph, with `New <noun>` copy, never a literal "+" in the label
(`rule/btn-icon-add-only`, `rule/copy-add-noun-only`):

```tsx
<Button
  variant="primary"
  leftIcon={
    <Icon>
      <Plus />
    </Icon>
  }
>
  New warehouse
</Button>
```

---

## Secondary button

Use secondary for supporting actions that are still real actions.

Examples:

- `Import`;
- `Reset count`;
- `Save & add another`;
- empty-state CTA when it is not the primary page action (`rule/empty-state-structure`);
- non-destructive alternative in a destructive confirmation, such as `Keep receipt`
  or `Keep open`.

The library already ships the Enterprise look: a **default (near-black) label + a
bold neutral border** (`rule/btn-secondary-black`). Do not gray the label and do
not add per-call color.

```tsx
<Button variant="secondary" onClick={handleImport}>
  Import
</Button>
```

Secondary is also the one variant allowed in a `size="sm"` bulk-action bar:

```tsx
<ButtonGroup>
  <Button variant="secondary" size="sm">
    Export
  </Button>
  <Button variant="secondary" size="sm">
    Archive
  </Button>
  <Button variant="secondary" size="sm">
    Delete
  </Button>
</ButtonGroup>
```

---

## Ghost button

Use ghost for cancel, dismiss, close, back, or keep-editing actions. Ghost is the
lowest-emphasis action and uses **regular** weight (`rule/btn-ghost-regular`).

Examples:

- `Cancel`;
- `Keep editing`;
- drawer/modal close actions;
- form footer cancel actions.

```tsx
<Button variant="ghost" onClick={onClose}>
  Cancel
</Button>
```

Rule: any button labelled `Cancel` / `Close` / `Dismiss` / `Back` /
`Keep editing` must be ghost. Do not use secondary for `Cancel`
(`rule/btn-cancel-ghost`).

---

## Secondary vs ghost decision

| Situation                                                                | Use                   |
| ------------------------------------------------------------------------ | --------------------- |
| User performs a supporting action                                        | `variant="secondary"` |
| User dismisses, cancels, closes, or goes back                            | `variant="ghost"`     |
| User chooses a safe alternative to a destructive action (`Keep receipt`) | `variant="secondary"` |
| User confirms a destructive action (`Delete`)                            | `variant="danger"`    |
| User submits the main form/page action                                   | `variant="primary"`   |

---

## Footer actions — `ButtonGroup footer`

Form, modal, and drawer footer actions go in a **`<ButtonGroup footer>`**
(`rule/btn-footer-group`). It right-aligns on desktop and goes full-width,
stacked, primary-on-top under 640px. Keep the DOM order with the **primary last** —
the CSS reverses it visually on mobile. Do not hand-roll per-page footer CSS and do
not reach for `isFullWidth` (`rule/btn-no-full-width`); full width is this
responsive footer behavior only.

```tsx
<ButtonGroup footer>
  <Button variant="ghost" onClick={onCancel}>
    Cancel
  </Button>
  <Button variant="primary" onClick={handleSubmit}>
    Save changes
  </Button>
</ButtonGroup>
```

`ButtonGroup` keeps buttons 8px apart (`rule/btn-group-gap-8`) — not configurable.
`isSplit` visually joins the first two children for a split-button trigger + menu
pair (the menu itself needs `Popover`).

---

## Danger button

A danger button is **text-only** (`rule/btn-danger-no-icon`) and never runs the
destructive action directly on click. It always opens a confirmation **`Modal`**
(`size="md"`) first (`rule/btn-danger-confirm`).

Confirmation copy follows the UXW library: title **"Delete {object}?"**, body
**"Deleted {object} cannot be restored."**, a danger confirm using the **same
verb+noun** ("Delete product" — never "OK/Confirm"), and a ghost **Cancel**.

```tsx
<>
  <Button variant="danger" onClick={() => setConfirmOpen(true)}>
    Delete product
  </Button>

  <Modal size="md" isOpen={confirmOpen} onClose={() => setConfirmOpen(false)}>
    <ModalContent>
      <ModalHeader>Delete product?</ModalHeader>
      <ModalBody>Deleted product cannot be restored.</ModalBody>
      <ModalFooter>
        <ButtonGroup footer>
          <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete}>
            Delete product
          </Button>
        </ButtonGroup>
      </ModalFooter>
    </ModalContent>
  </Modal>
</>
```

On success, show a success `Toast` — a short past-participle phrase like
`Product deleted` (`rule/btn-save-toast`). The same applies to save / submit /
approve.

---

## Icon usage

- A button is **text-only by default**. The only button that carries a `leftIcon`
  is a create button (`New <noun>`), for every variant (`rule/btn-icon-add-only`).
  Any other icon (download, upload, filter, export, save) is added **only when
  explicitly requested** — do not decorate on your own.
- Every icon is the Pixel `Icon` wrapping a lucide glyph
  (`rule/icon-pixel-library`); verify a design-system glyph name via the
  `mekari-pixel-web` MCP (`get-icon-name`) when needed. No raw `<svg>`, emoji, or
  image.
- An **icon-only** button carries both an `aria-label` and a `Tooltip` naming the
  action (`rule/btn-icon-tooltip`).
- An icon-only button is a **36×36 square holding a 20px icon** — pass the
  `iconOnly` prop and put the glyph in `<Icon size="sm">` (`rule/btn-icon-36`).
  Never ship a bare icon button at the default text padding:

  ```tsx
  <Tooltip content="Remove">
    <Button variant="tertiary" iconOnly aria-label="Remove instruction 2">
      <Icon size="sm">
        <Minus />
      </Icon>
    </Button>
  </Tooltip>
  ```

- A button that opens a menu of options must be a real `Popover`; a `rightIcon`
  chevron is only ever the trigger (`rule/btn-dropdown-mppopover`).

---

## Loading & disabled

Do **not** use the disabled state for validation. Keep action buttons clickable
and show an inline error on click (`rule/btn-no-disabled-validation`,
`rule/form-errors-inline`). The only allowed disable is a duplicate-submit lock
while the action is already running, via `isLoading`:

```tsx
<Button variant="primary" isLoading={isSubmitting} onClick={handleSubmit}>
  Save changes
</Button>
```

`isLoading` swaps the left icon for a spinner and disables the button for the
duration; do not additionally gray it to signal "not ready".

---

## Rules recap

- Exactly one `variant="primary"` per screen/modal (`rule/btn-one-primary`).
- Cancel/dismiss is always ghost (`rule/btn-cancel-ghost`); ghost is regular
  weight (`rule/btn-ghost-regular`).
- Secondary = near-black label + bold border, never gray (`rule/btn-secondary-black`).
- Omit `size` (`md` default, `rule/btn-no-size-md`); `size="sm"` only in a
  secondary bulk bar (`rule/btn-sm-secondary-only`, `rule/btn-sm-dropdown-only`).
- Buttons hug their content; no `isFullWidth` (`rule/btn-no-full-width`).
- Danger is text-only (`rule/btn-danger-no-icon`) and confirms in a Modal first
  (`rule/btn-danger-confirm`).
- Icons only on `New <noun>` create buttons unless explicitly requested
  (`rule/btn-icon-add-only`, `rule/icon-pixel-library`).
- Footer actions live in `<ButtonGroup footer>` (`rule/btn-footer-group`).
- No disabled-for-validation; inline error instead (`rule/btn-no-disabled-validation`).
- Icon buttons inside table rows are a separate table-action pattern; do not infer
  page-button rules from row kebabs or row hover buttons.
