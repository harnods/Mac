"use client";

import {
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
import type { LateInfo } from "@/app/actions/crew-self";

/** Shown right after a late clock-in: when they came in, the target, and this month's count. */
export function LateClockInSheet({
  info,
  shiftName,
  open,
  onOpenChange,
}: {
  info: LateInfo | null;
  shiftName?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const close = () => onOpenChange(false);
  return (
    <Modal isOpen={open} onClose={close} size="sm">
      <ModalContent>
        <ModalHeader>
          Kamu telat hari ini
          <ModalCloseButton />
        </ModalHeader>
        {info && (
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-4)" }}>
              <Text as="p" size="body">
                Kamu clock in pukul {info.clockIn}, padahal shift{shiftName ? ` ${shiftName}` : ""} mulai pukul{" "}
                {info.shiftStart}. Idealnya clock in 10 menit sebelum shift dimulai — paling lambat pukul {info.expectedBy}.
              </Text>
              <Text as="p" size="body">
                Bulan ini kamu sudah telat {info.lateCount} kali.
              </Text>
              <Text as="p" size="body">
                Setiap menit berharga — datang lebih awal, mulai hari dengan tenang. Kamu pasti bisa lebih baik besok!
              </Text>
            </div>
          </ModalBody>
        )}
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="primary" onClick={close}>
              Saya mengerti
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
