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
import { cancelPrepOrder } from "@/app/actions/prep-orders";

/** "Cancel prep order": confirms in a Pixel Modal first (rule/btn-danger-confirm). */
export function CancelPrepButton({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function handleCancel() {
    setError(null);
    start(async () => {
      const res = await cancelPrepOrder(id);
      if (!res.ok) {
        setError(res.error);
      } else {
        toast.success("Prep order cancelled");
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Cancel prep order
      </Button>

      <Modal isOpen={open} onClose={() => setOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            Cancel prep order?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              {error && <Banner variant="danger">{error}</Banner>}
              <Text as="p" size="body">
                The prep order will be cancelled. No stock changes will be made.
              </Text>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Keep prep order
              </Button>
              <Button variant="danger" onClick={handleCancel} isLoading={pending}>
                Cancel prep order
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
