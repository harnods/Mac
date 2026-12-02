"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  DatePicker,
  Banner,
  Button,
  ButtonGroup,
  FormControl,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Text,
  toast,
} from "@/pixel";
import { setEmployeeActive } from "@/app/actions/employees";

function todayISO() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/** Confirm marking a crew inactive, capturing the effective date. After this
 *  date the crew no longer appears in the schedule. */
export function EmployeeInactivateDialog({
  id,
  name,
  open,
  onOpenChange,
}: {
  id: string;
  name: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function close() {
    setError(null);
    setServerError(null);
    onOpenChange(false);
  }

  function confirm(e: FormEvent) {
    e.preventDefault();
    if (!date) {
      setError("You must fill in effective date");
      return;
    }
    start(async () => {
      const res = await setEmployeeActive(id, false, date);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(`${name} marked inactive`);
      close();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={close} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
      <ModalContent>
        <ModalHeader>
          Mark {name} inactive?
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={confirm} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <Text>From the effective date, this crew drops off the schedule. You can reactivate them anytime.</Text>
              <FormControl
                label="Effective date"
                htmlFor="inactive-date"
                isRequired
                isInvalid={!!error}
                errorMessage={error}
              >
                <DatePicker
                  isFullWidth={false}
                  id="inactive-date"
                  value={date}
                  isInvalid={!!error}
                  onChange={(v) => {
                    setDate(v);
                    setError(null);
                  }}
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
                Mark inactive
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
