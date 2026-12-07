"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionsMenu, Button, ButtonGroup, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader, Text, toast } from "@/pixel";
import { cancelPurchaseOrder } from "@/app/actions/purchasing";

/** An ordered purchase order's Actions menu: cancel it, behind a confirm. */
export function PurchaseOrderActions({ id, number }: { id: string; number: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const cancel = () =>
    start(async () => {
      const res = await cancelPurchaseOrder(id);
      if (!res.ok) {
        // A workflow step with no field to sit under.
        toast.error(res.error); // pixel-police-allow-toast-error
        return;
      }
      toast.success("Purchase order cancelled");
      setConfirm(false);
      router.refresh();
    });
  return (
    <>
      <ActionsMenu groups={[[{ label: "Cancel purchase order", onClick: () => setConfirm(true) }]]} />
      <Modal isOpen={confirm} onClose={() => setConfirm(false)} size="sm">
        <ModalContent>
          <ModalHeader>
            Cancel purchase order {number}?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <Text>The order is kept as cancelled and nothing is added to the stock. Its request items can go on a new purchase order.</Text>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Keep order
              </Button>
              <Button variant="danger" onClick={cancel} isLoading={pending}>
                Cancel order
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
