"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Text,
  toast,
} from "@/pixel";
import { resignEmployee } from "@/app/actions/employees";

/** Mark a crew as resigned: the termination date and the last working day. */
export function EmployeeResignDialog({
  id,
  name,
  terminationDate: initialTermination,
  lastDay: initialLastDay,
  open,
  onOpenChange,
}: {
  id: string;
  name: string;
  terminationDate?: string | null;
  lastDay?: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [terminationDate, setTerminationDate] = useState(initialTermination ?? "");
  const [lastDay, setLastDay] = useState(initialLastDay ?? "");
  const [errors, setErrors] = useState<{ termination?: string; lastDay?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  function close() {
    setErrors({});
    setServerError(null);
    onOpenChange(false);
  }

  function handleResign(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!terminationDate) next.termination = "You must fill in termination date";
    if (!lastDay) next.lastDay = "You must fill in last day";
    setErrors(next);
    if (next.termination || next.lastDay) return;
    start(async () => {
      const res = await resignEmployee(id, { termination_date: terminationDate, last_day: lastDay });
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(`${name} marked as resigned`);
      close();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          Resign {name}?
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleResign} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <Text>Mark this crew as resigned. Set the termination date and last working day.</Text>
              <FormControl
                label="Termination date"
                htmlFor="termination-date"
                isRequired
                isInvalid={!!errors.termination}
                errorMessage={errors.termination}
              >
                <Input
                  id="termination-date"
                  type="date"
                  value={terminationDate}
                  isInvalid={!!errors.termination}
                  onChange={(e) => setTerminationDate(e.target.value)}
                />
              </FormControl>
              <FormControl
                label="Last day"
                htmlFor="last-day"
                isRequired
                isInvalid={!!errors.lastDay}
                errorMessage={errors.lastDay}
              >
                <Input
                  id="last-day"
                  type="date"
                  value={lastDay}
                  isInvalid={!!errors.lastDay}
                  onChange={(e) => setLastDay(e.target.value)}
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                Resign crew
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
