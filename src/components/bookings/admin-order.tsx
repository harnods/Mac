"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonGroup, Icon, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader, Text, Tooltip, toast } from "@/pixel";
import { CircleMinus } from "@/pixel/icons";
import { deleteGuestOrder, saveGuestOrder } from "@/app/actions/bookings";
import { OrderPicker, type OrderLine, type OrderMenu } from "./order-picker";
import type { PaySettings } from "@/lib/bookings";

/** Add or change one guest's order from the back office (for a guest who ordered by phone). */
export function AdminOrder({
  bookingId,
  orderId,
  menu,
  initial,
  initialName,
  initialNote,
  pay,
}: {
  bookingId: string;
  orderId: string | null;
  menu: OrderMenu;
  initial: OrderLine[];
  initialName: string;
  initialNote: string;
  pay: PaySettings;
}) {
  const router = useRouter();
  return (
    <OrderPicker
      pay={pay}
      guestPaysLabel="Guest pays"
      menu={menu}
      initial={initial}
      initialName={initialName}
      initialNote={initialNote}
      nameLabel="Guest"
      submitLabel={orderId ? "Save order" : "Add order"}
      removeLabel={orderId ? "Remove order" : undefined}
      onSubmit={async (lines, note, name) => {
        const r = await saveGuestOrder(bookingId, orderId, { name, note, lines });
        if (!r.ok) return r;
        toast.success(orderId ? (lines.length ? "Order saved" : "Order removed") : "Order added");
        router.push(`/bookings/${bookingId}`);
        router.refresh();
        return { ok: true };
      }}
    />
  );
}

/** The (−) on a guest's row in the booking's orders, behind a confirm. */
export function RemoveGuestOrder({ bookingId, orderId, guest }: { bookingId: string; orderId: string; guest: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const remove = () =>
    start(async () => {
      const r = await deleteGuestOrder(bookingId, orderId);
      if (!r.ok) toast.error(r.error);
      else {
        toast.success("Order removed");
        setOpen(false);
        router.refresh();
      }
    });
  return (
    <>
      <Tooltip content="Remove order">
        <Button type="button" variant="ghost" iconOnly aria-label={`Remove ${guest}'s order`} onClick={() => setOpen(true)}>
          <Icon size="sm">
            <CircleMinus />
          </Icon>
        </Button>
      </Tooltip>
      <Modal isOpen={open} onClose={() => setOpen(false)} size="sm">
        <ModalContent>
          <ModalHeader>
            Remove {guest}&apos;s order?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <Text>Their items come off the booking. This can&apos;t be undone.</Text>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={remove} isLoading={pending}>
                Remove
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
