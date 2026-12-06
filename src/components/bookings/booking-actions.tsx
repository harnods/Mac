"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionsMenu, Button, ButtonGroup, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader, Text, toast } from "@/pixel";
import { deleteBooking, setBookingStatus } from "@/app/actions/bookings";
import type { BookingStatus } from "@/lib/bookings";

/**
 * The booking's Actions menu: edit it or its pre-order, move it along
 * (confirm, complete, cancel, reopen) and delete it last, behind a confirm.
 */
export function BookingActions({ id, status, canEdit, canDelete }: { id: string; status: BookingStatus; canEdit: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const move = (next: BookingStatus, done: string) =>
    start(async () => {
      const r = await setBookingStatus(id, next);
      if (!r.ok) toast.error(r.error);
      else {
        toast.success(done);
        router.refresh();
      }
    });
  const remove = () =>
    start(async () => {
      const r = await deleteBooking(id);
      if (!r.ok) toast.error(r.error);
      else {
        toast.success("Booking deleted");
        router.push("/bookings");
        router.refresh();
      }
    });
  return (
    <>
      <ActionsMenu
        groups={[
          [
            { label: "Edit", href: `/bookings/${id}/edit`, hidden: !canEdit },
            { label: "Edit pre-order", href: `/bookings/${id}/order`, hidden: !canEdit || status === "cancelled" },
          ],
          [
            { label: "Confirm", onClick: () => move("confirmed", "Booking confirmed"), hidden: !canEdit || status !== "new" },
            { label: "Mark as completed", onClick: () => move("completed", "Booking completed"), hidden: !canEdit || (status !== "confirmed" && status !== "new") },
            { label: "Cancel booking", onClick: () => move("cancelled", "Booking cancelled"), hidden: !canEdit || status === "cancelled" || status === "completed" },
            { label: "Reopen", onClick: () => move("new", "Booking reopened"), hidden: !canEdit || (status !== "cancelled" && status !== "completed") },
          ],
          [{ label: "Delete", onClick: () => setConfirmDelete(true), hidden: !canDelete }],
        ]}
      />
      <Modal isOpen={confirmDelete} onClose={() => setConfirmDelete(false)} size="sm">
        <ModalContent>
          <ModalHeader>
            Delete booking?
            <ModalCloseButton />
          </ModalHeader>
          <ModalBody>
            <Text>The booking and its pre-order are deleted, and its link stops working. This can&apos;t be undone.</Text>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={remove} isLoading={pending}>
                Delete
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
