"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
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
import { setCrewLogin } from "@/app/actions/employees";

/** Set or change the email a crew signs in to the crew app with. */
export function CrewLoginButton({ employeeId, currentEmail }: { employeeId: string; currentEmail: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(currentEmail ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function openModal() {
    setEmail(currentEmail ?? "");
    setError(null);
    setOpen(true);
  }

  function save(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await setCrewLogin(employeeId, email.trim());
      if (!res.ok) {
        // The action validates the email: show its reason under the field.
        setError(res.error);
        return;
      }
      toast.success(currentEmail ? "Login diperbarui" : "Login dibuat");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="textLink" onClick={openModal}>
        {currentEmail ? "Change login email" : "Set login email"}
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} size="md" isCloseOnEsc={false} isCloseOnOverlayClick={false}>
        <ModalContent>
          <ModalHeader>
            {currentEmail ? "Change login email" : "Set login email"}
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={save} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                <Text>
                  The email this crew uses to sign in to the crew app (me.machimoto.cafe). Their password is reset to
                  crew-2026, and they must change it the next time they sign in.
                </Text>
                <FormControl
                  label="Login email"
                  htmlFor="crew-login-email"
                  isInvalid={!!error}
                  errorMessage={error}
                >
                  <Input
                    id="crew-login-email"
                    type="email"
                    value={email}
                    isFullWidth
                    isInvalid={!!error}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError(null);
                    }}
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={pending}>
                  Save
                </Button>
              </ButtonGroup>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </>
  );
}
