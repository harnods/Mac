# Modal

**Pixel components**: `Modal`, `ModalContent`, `ModalHeader`, `ModalBody`, `ModalFooter`, `ModalCloseButton`, `ButtonGroup`, `Button`
**Import**: `@/components/pixel`
**Purpose**: Centered overlay dialog for a focused, interrupting task (confirm, quick edit, short form). Blocks the page (`rule/modal-use-pixel-modal`).

> There is no custom app modal. Use the Pixel React `Modal` directly, composed
> from the subcomponents below. Never hand-roll an overlay `<div>`.

---

## When to use

| Use a…     | When                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| **Modal**  | Short, interrupting decision/action that needs focus (confirm delete, quick edit). Blocks the page.            |
| **Drawer** | Contextual side panel where the user keeps the page context (detail, longer edit). See [Drawer.md](Drawer.md). |
| **Page**   | Long forms or multi-step flows.                                                                                |

---

## Anatomy

- `Modal` owns the portal, overlay, and open/close behavior. It takes `isOpen`
  (boolean) and `onClose` (`() => void`); `size` defaults to `'md'`.
- `ModalContent` is the surface panel that holds Header/Body/Footer.
- `ModalHeader` holds the title + a `<ModalCloseButton />` (lifted to the far
  right of the row automatically).
- `ModalBody` holds the content.
- `ModalFooter` holds actions: **ghost Cancel + primary confirm**
  (`rule/btn-cancel-ghost`), wrapped in a `<ButtonGroup footer>`
  (`rule/btn-footer-group`).

Sizes: `'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'`. Use `size="md"` for
confirms (`rule/modal-use-pixel-modal`).

---

## Closing — × only (`rule/modal-drawer-close-explicit-only`)

In this React library `isCloseOnEsc` and `isCloseOnOverlayClick` already default
to `false`, but set **both explicitly** on every `Modal` and always render a real
`<ModalCloseButton />`. The only way out is that × (or an explicit Cancel/confirm
action) — never a stray Esc or overlay click that would silently discard
in-progress input.

```tsx
<Modal isOpen={isOpen} onClose={close} isCloseOnEsc={false} isCloseOnOverlayClick={false}>
```

---

## Example — confirm action

```tsx
import { useState } from 'react';
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  ButtonGroup,
  Text,
} from '@/components/pixel';

export function ConfirmActionModal() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      size="md"
      isCloseOnEsc={false}
      isCloseOnOverlayClick={false}
    >
      <ModalContent>
        <ModalHeader>
          Confirm action
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <Text>Review the impact before continuing.</Text>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button variant="primary" onClick={close}>
              Confirm
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
```

Notes:

- `ModalCloseButton` is prop-less — it reads `onClose` from the `Modal` context.
- The `<h2>` title and the dialog's `aria-labelledby` are auto-wired, so the
  dialog is named from the header text with no extra props.
- Keep DOM order primary **last** inside `ButtonGroup footer`; it renders
  right-aligned on desktop and full-width stacked (primary on top) on mobile.

---

## Danger confirm (`rule/btn-danger-confirm`)

A destructive action never runs directly on click — it opens a confirm `Modal`
(`size="md"`) first. Follow the UXW copy: title **"Delete {object}?"**, body
**"Deleted {object} cannot be restored."**, a **danger** confirm reusing the same
verb+noun ("Delete product" — never "OK"/"Confirm"), and a ghost **Cancel**.

```tsx
<Modal isOpen={isOpen} onClose={close} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
  <ModalContent>
    <ModalHeader>
      Delete product?
      <ModalCloseButton />
    </ModalHeader>
    <ModalBody>
      <Text>Deleted product cannot be restored.</Text>
    </ModalBody>
    <ModalFooter>
      <ButtonGroup footer>
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button variant="danger" onClick={handleDelete}>
          Delete product
        </Button>
      </ButtonGroup>
    </ModalFooter>
  </ModalContent>
</Modal>
```

Danger buttons are text-only (`rule/btn-danger-no-icon`). On success, show a
success `Toast` (`rule/btn-save-toast`).

---

## Related rules

- `rule/modal-use-pixel-modal` — every modal is the Pixel `Modal`; never a hand-rolled overlay.
- `rule/modal-drawer-close-explicit-only` — × only; both close-on-\* set to `false`.
- `rule/btn-cancel-ghost` — Cancel is `variant="ghost"`.
- `rule/btn-footer-group` — footer actions in `<ButtonGroup footer>`, primary last.
- `rule/btn-one-primary` — exactly one `variant="primary"` per modal.
- `rule/btn-danger-confirm` — destructive actions confirm in a modal first.
- `rule/form-actions-always-present` — footer Cancel + primary are always rendered.
