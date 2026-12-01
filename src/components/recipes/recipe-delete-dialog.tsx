"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  toast,
} from "@/pixel";
import { deleteRecipe } from "@/app/actions/recipes";

/** Confirm before deleting one recipe (rule/btn-danger-confirm). */
export function RecipeDeleteDialog({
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

  function close() {
    setServerError(null);
    onOpenChange(false);
  }

  function handleDelete() {
    start(async () => {
      const res = await deleteRecipe(id);
      if (!res.ok) { setServerError(res.error); return; }
      toast.success("Recipe deleted");
      close();
      if (redirectAfter) router.push(redirectAfter);
      else router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md">
      <ModalContent>
        <ModalHeader>
          Delete {name}?
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <Text>Deleted recipes cannot be restored.</Text>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} isLoading={pending}>
              Delete recipe
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
