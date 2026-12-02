"use client";

import { useState, useTransition, type FormEvent } from "react";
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
  Select,
  toast,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { createUser } from "@/app/actions/permissions";
import { DEFAULT_CREW_PASSWORD, roleLabel } from "@/lib/permissions";

type Field = "full_name" | "email" | "role";

/**
 * Title-bar "New user": a login that is not crew (e.g. "Admin bar"). It never
 * shows up in crew, payroll or attendance. Only roles with back-office access
 * are offered — without it (and without being crew) the user couldn't sign in
 * anywhere. Crew get their login from the crew form instead.
 */
export function NewUserButton({ roles }: { roles: string[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function close() {
    setOpen(false);
    setName("");
    setEmail("");
    setRole("");
    setErrors({});
    setServerError(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    if (!name.trim()) next.full_name = "You must fill in name";
    if (!email.trim()) next.email = "You must fill in email";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter a valid email";
    if (!role) next.role = "You must select role";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setServerError(null);
    start(async () => {
      const res = await createUser({ full_name: name, email, role });
      if (!res.ok) {
        if (res.field) setErrors({ [res.field]: res.error });
        else setServerError(res.error);
        return;
      }
      toast.success("User created");
      close();
      // The users table keeps its own copy: reload to pick up the new user.
      window.location.reload();
    });
  }

  return (
    <>
      <Button leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New user
      </Button>
      <Modal isOpen={open} onClose={close} size="md">
        <ModalContent>
          <ModalHeader>
            New user
            <ModalCloseButton />
          </ModalHeader>
          <form onSubmit={submit} noValidate>
            <ModalBody>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                {serverError && <Banner variant="danger">{serverError}</Banner>}
                <FormControl
                  label="Name"
                  htmlFor="new-user-name"
                  isRequired
                  isInvalid={!!errors.full_name}
                  errorMessage={errors.full_name}
                >
                  <Input
                    id="new-user-name"
                    value={name}
                    isFullWidth
                    isInvalid={!!errors.full_name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </FormControl>
                <FormControl
                  label="Email"
                  htmlFor="new-user-email"
                  isRequired
                  isInvalid={!!errors.email}
                  errorMessage={errors.email}
                  helpText={`They sign in with this email. First password ${DEFAULT_CREW_PASSWORD}, changed on first login.`}
                >
                  <Input
                    id="new-user-email"
                    type="email"
                    value={email}
                    isFullWidth
                    isInvalid={!!errors.email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </FormControl>
                <FormControl label="Role" isRequired isInvalid={!!errors.role} errorMessage={errors.role}>
                  <Select
                    aria-label="Role"
                    placeholder="Select role"
                    value={role}
                    isInvalid={!!errors.role}
                    onChange={(e) => setRole(e.target.value)}
                    options={roles.map((r) => ({ value: r, label: roleLabel(r) }))}
                  />
                </FormControl>
              </div>
            </ModalBody>
            <ModalFooter>
              <ButtonGroup footer>
                <Button variant="ghost" type="button" onClick={close}>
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
