"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/pixel";
import {
  Banner,
  Button,
  ButtonGroup,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Text,
} from "@/pixel";
import { deleteItem, setProductStatus } from "@/app/actions/inventory";

/**
 * Confirm before deleting one item (rule/btn-danger-confirm). A product that
 * has sales can't be deleted: the dialog says so and offers Archive instead.
 */
export function ItemDeleteDialog({
  id,
  name,
  open,
  onOpenChange,
  redirectAfter,
}: {
  id: string;
  name: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  redirectAfter?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [archivable, setArchivable] = useState(false);

  function close() {
    setServerError(null);
    setArchivable(false);
    onOpenChange(false);
  }

  function handleArchive() {
    start(async () => {
      const res = await setProductStatus(id, "archived");
      if (!res.ok) { setServerError(res.error); return; }
      toast.success("Product archived");
      close();
      router.refresh();
    });
  }

  function handleDelete() {
    start(async () => {
      const res = await deleteItem(id);
      if (!res.ok) {
        if ("archivable" in res) { setArchivable(true); setServerError(null); return; }
        setServerError(res.error);
        return;
      }
      toast.success("Item deleted");
      close();
      if (redirectAfter) router.push(redirectAfter);
      else router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          {archivable ? "Archive" : "Delete"} {name}?
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            {archivable ? (
              <Text>
                {name} has sales, so it can&apos;t be deleted. Archive it instead: it leaves the menu and the
                product list, and its sales history stays.
              </Text>
            ) : (
              <Text>Deleted items cannot be restored. The item is removed from inventory.</Text>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            {archivable ? (
              <Button onClick={handleArchive} isLoading={pending}>
                Archive product
              </Button>
            ) : (
              <Button variant="danger" onClick={handleDelete} isLoading={pending}>
                Delete item
              </Button>
            )}
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
