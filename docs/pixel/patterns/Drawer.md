# Drawer

**Pixel components**: `Drawer`, `DrawerContent`, `DrawerHeader`, `DrawerBody`, `DrawerFooter`, `DrawerCloseButton`, `ButtonGroup`, `Button`
**Import**: `@/components/pixel`
**Purpose**: Floating side panel that slides in from the **right** for contextual detail or editing without leaving the current page.

> This React library ships a **working `Drawer`** (unlike the old Vue build).
> Use it directly — never hand-roll a portal/overlay shell
> (`rule/drawer-pixel-component`).

---

## Modal vs Drawer

| Use a…     | When                                                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Drawer** | User benefits from keeping the underlying page context — view/edit a record's detail, side-by-side reference, longer forms that aren't a full page. Slides from the right, always floating. |
| **Modal**  | Short, interrupting decision that needs full focus and blocks the page (confirm delete). See [Modal.md](Modal.md).                                                                          |

---

## Anatomy

- `Drawer` owns the portal, overlay, slide-in, and open/close behavior. It takes
  `isOpen` (boolean) and `onClose` (`() => void`); `size` defaults to `'md'`.
- The panel is **right-only** and **always floating** — detached from the edges
  with a 12px gap and 12px rounded corners. `size` sets its width.
- `DrawerContent` is the surface panel that holds Header/Body/Footer.
- `DrawerHeader` holds the title + a `<DrawerCloseButton onClose={close} />`
  (lifted to the far right of the row automatically).
- `DrawerBody` holds scrollable content (detail fields or a form — reuse the
  Form field anatomy).
- `DrawerFooter` holds actions: **ghost Cancel + primary confirm**
  (`rule/btn-cancel-ghost`), wrapped in a `<ButtonGroup footer>`
  (`rule/btn-footer-group`).

Sizes: `'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'`.

Note: unlike `ModalCloseButton`, `DrawerCloseButton` takes an explicit
`onClose` handler — pass your close function to it.

---

## Closing — × only (`rule/drawer-close-explicit-only`)

In this React library `isCloseOnEsc` and `isCloseOnOverlayClick` already default
to `false`, but set **both explicitly** on every `Drawer` and always render a real
`<DrawerCloseButton />`. The only way out is that × (or an explicit Cancel/Apply
action) — never a stray Esc or overlay click that would silently discard
in-progress input or context. See `rule/modal-drawer-close-explicit-only`.

```tsx
<Drawer isOpen={isOpen} onClose={close} isCloseOnEsc={false} isCloseOnOverlayClick={false}>
```

---

## Example — detail / edit drawer

```tsx
import { useState } from 'react';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerCloseButton,
  Button,
  ButtonGroup,
  Text,
} from '@/components/pixel';

export function RecordDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={close}
      size="md"
      isCloseOnEsc={false}
      isCloseOnOverlayClick={false}
    >
      <DrawerContent>
        <DrawerHeader>
          Record detail
          <DrawerCloseButton onClose={close} />
        </DrawerHeader>
        <DrawerBody>
          <Text>Scrollable content — detail fields or a form.</Text>
        </DrawerBody>
        <DrawerFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              Save changes
            </Button>
          </ButtonGroup>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
```

Notes:

- The `<h2>` title and the dialog's `aria-labelledby` are auto-wired from the
  header text; pass `aria-labelledby` on `Drawer` only to override.
- Keep DOM order primary **last** inside `ButtonGroup footer`.
- Edit-form primary reads **"Save changes"**; create-form primary reads
  **"Save"** (`rule/form-edit-save-changes`).

---

## "All filters" drawer — local draft, commit on Apply (`rule/filter-drawer-footer`)

A filter drawer edits a **local draft** in component state and commits to the
parent **only on Apply** — never mutating the parent's filter state live. The
footer has **ghost "Reset filter"** on the left and **ghost Cancel + primary
Apply** on the right; Apply is never disabled and Reset is never dropped.

```tsx
import { useState } from 'react';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerCloseButton,
  Button,
  ButtonGroup,
} from '@/components/pixel';

export function AllFiltersDrawer({ isOpen, onClose, filters, onApply, emptyFilters }) {
  // Local draft — the parent's filters are untouched until Apply.
  const [draft, setDraft] = useState(filters);

  const apply = () => {
    onApply(draft);
    onClose();
  };
  const reset = () => setDraft(emptyFilters);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      isCloseOnEsc={false}
      isCloseOnOverlayClick={false}
    >
      <DrawerContent>
        <DrawerHeader>
          All filters
          <DrawerCloseButton onClose={onClose} />
        </DrawerHeader>
        <DrawerBody>{/* Filter fields bound to `draft` / `setDraft` */}</DrawerBody>
        <DrawerFooter>
          <ButtonGroup footer isSplit>
            <Button variant="ghost" onClick={reset}>
              Reset filter
            </Button>
            <ButtonGroup>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" onClick={apply}>
                Apply
              </Button>
            </ButtonGroup>
          </ButtonGroup>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
```

---

## Related rules

- `rule/drawer-pixel-component` — side panels use the Pixel `Drawer`; never a hand-rolled Teleport/portal overlay.
- `rule/drawer-close-explicit-only` / `rule/modal-drawer-close-explicit-only` — × only; both close-on-\* set to `false`.
- `rule/filter-drawer-footer` — "All filters" edits a local draft, commits on Apply; Reset left, ghost Cancel + primary Apply right.
- `rule/btn-cancel-ghost` — Cancel is `variant="ghost"`.
- `rule/btn-footer-group` — footer actions in `<ButtonGroup footer>`, primary last.
- `rule/btn-one-primary` — exactly one `variant="primary"` per drawer.
- `rule/form-edit-save-changes` — edit primary "Save changes"; create primary "Save".
