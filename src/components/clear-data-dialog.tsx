"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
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
} from "@/components/pixel";
import { clearAllData } from "@/app/actions/dev";

const CONFIRM_WORD = "DELETE";

export function ClearDataDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  function handleClose() {
    if (pending) return;
    setConfirm("");
    setError(null);
    setServerError(null);
    onOpenChange(false);
  }

  function handleClear() {
    // rule/btn-no-disabled-validation: the button stays clickable and the
    // reason shows inline under the field.
    if (confirm !== CONFIRM_WORD) {
      setError(`Type ${CONFIRM_WORD} to confirm.`);
      return;
    }
    start(async () => {
      const res = await clearAllData();
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success("All data cleared");
      setConfirm("");
      setError(null);
      onOpenChange(false);
      router.push("/inventory");
      router.refresh();
    });
  }

  return (
    <Modal isOpen={open} onClose={handleClose} size="md">
      <ModalContent>
        <ModalHeader>
          Clear all data?
          <ModalCloseButton />
        </ModalHeader>
        <ModalBody>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
            {serverError && <Banner variant="danger">{serverError}</Banner>}
            <Text>
              This permanently deletes all operational data: inventory, recipes, prep orders, purchases,
              sales and stock movements. User accounts are not affected. Cleared data cannot be restored.
            </Text>
            <FormControl
              label={`Type ${CONFIRM_WORD} to confirm`}
              htmlFor="confirm-input"
              isInvalid={!!error}
              errorMessage={error}
            >
              <Input
                id="confirm-input"
                value={confirm}
                isInvalid={!!error}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setError(null);
                }}
                autoComplete="off"
              />
            </FormControl>
          </div>
        </ModalBody>
        <ModalFooter>
          <ButtonGroup footer>
            <Button variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleClear} isLoading={pending}>
              Clear all data
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
