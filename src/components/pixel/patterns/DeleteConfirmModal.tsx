'use client';

import { type ReactNode } from 'react';
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
} from '../Modal';
import { Button } from '../Button';
import { ButtonGroup } from '../ButtonGroup';

/**
 * DeleteConfirmModal — the ONE confirmation modal for a destructive delete, so
 * every "Delete X?" reads the same. The copy follows Mekari's UXW library
 * "Delete {object}?" template (see `pixel-guardian/references/uxw-copy-library.md`):
 *
 *   • Title — `Delete {object}?` (sentence case, question mark).
 *   • Description — the impact of the action, sentence case with a period.
 *     Defaults to the library's generic line "Deleted {object} cannot be
 *     restored."; pass `description` for a more specific impact.
 *   • Primary — a danger `Delete` button (same word as the action); Cancel is
 *     ghost (`rule/btn-cancel-ghost`, `rule/btn-danger-confirm`).
 *
 * Always `size="sm"`, and — being destructive — dismissable only by an explicit
 * ×/Cancel (Esc / overlay-click stay off, the Modal default).
 *
 * Use this for EVERY delete confirmation — never hand-roll the copy or a bespoke
 * confirm dialog. For a non-destructive confirm (disable, submit, save) use a
 * plain Modal; this pattern is delete-only.
 */
export interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** The thing being deleted — fills the "Delete {object}?" title and the
   *  default "Deleted {object} cannot be restored." description. */
  object: ReactNode;
  /** Override the whole title (default: `Delete {object}?`). */
  title?: ReactNode;
  /** Override the impact line (default: `Deleted {object} cannot be restored.`). */
  description?: ReactNode;
  /** Primary button label (default: "Delete" — the UXW rule: same word as the action). */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Spinner + disabled state on the Delete button while the delete runs. */
  isLoading?: boolean;
}

export function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  object,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  isLoading = false,
}: DeleteConfirmModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm">
      <ModalContent>
        <ModalHeader>
          {title ?? <>Delete {object}?</>}
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>{description ?? <>Deleted {object} cannot be restored.</>}</ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button type="button" variant="ghost" onClick={onClose}>
              {cancelLabel}
            </Button>
            <Button type="button" variant="danger" isLoading={isLoading} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
