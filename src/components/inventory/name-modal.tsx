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
} from "@/pixel";

/**
 * A one-field create / rename modal for inventory master data (unit code,
 * location name, category name): FormControl with a counter, inline required
 * error, a danger Banner for a server error, ghost Cancel + primary Save.
 * `onSubmit` returns the action result; on success the modal closes.
 */
export function NameModal({
  isOpen,
  onClose,
  title,
  label,
  initialValue = "",
  maxLength,
  submitLabel = "Save",
  onSubmit,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  /** Field label, e.g. "Name" or "Code". */
  label: string;
  initialValue?: string;
  maxLength?: number;
  submitLabel?: string;
  onSubmit: (value: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  if (!isOpen) return null;
  return (
    <NameModalOpen
      onClose={onClose}
      title={title}
      label={label}
      initialValue={initialValue}
      maxLength={maxLength}
      submitLabel={submitLabel}
      onSubmit={onSubmit}
    />
  );
}

/** Mounted only while open, so every open starts from `initialValue`. */
function NameModalOpen({
  onClose,
  title,
  label,
  initialValue,
  maxLength,
  submitLabel,
  onSubmit,
}: {
  onClose: () => void;
  title: string;
  label: string;
  initialValue: string;
  maxLength?: number;
  submitLabel: string;
  onSubmit: (value: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fieldId = `name-modal-${label.toLowerCase()}`;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!value.trim()) {
      setError(`You must fill in ${label.toLowerCase()}`);
      return;
    }
    start(async () => {
      const res = await onSubmit(value);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      onClose();
    });
  }

  return (
    <Modal isOpen onClose={onClose} size="md">
      <ModalContent>
        <ModalHeader>
          {title}
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={submit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl
                label={label}
                htmlFor={fieldId}
                isRequired
                isInvalid={!!error}
                errorMessage={error}
                maxLength={maxLength}
                valueLength={maxLength ? value.length : undefined}
              >
                <Input
                  id={fieldId}
                  isFullWidth
                  autoFocus
                  autoComplete="off"
                  isInvalid={!!error}
                  value={value}
                  maxLength={maxLength}
                  onChange={(e) => {
                    setValue(e.target.value);
                    setError(null);
                  }}
                />
              </FormControl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                {submitLabel}
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
