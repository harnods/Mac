"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Banner, Button, ButtonGroup, FormControl, InfoList, Input, Modal, ModalBody, ModalCloseButton, ModalContent,
  ModalFooter, ModalHeader,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { createTenant } from "@/app/actions/platform";

type Field = "name" | "slug" | "ownerName" | "ownerEmail";
const EMPTY: Record<Field, string> = { name: "", slug: "", ownerName: "", ownerEmail: "" };

/** A short name from the business name: lowercase letters, numbers and hyphens. */
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/**
 * Title-bar "New tenant": creates the tenant with its starting data and the
 * owner's login, then shows the first password once.
 */
export function NewTenantButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [slugEdited, setSlugEdited] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [pending, start] = useTransition();

  function close() {
    setOpen(false);
    setValues(EMPTY);
    setSlugEdited(false);
    setErrors({});
    setServerError(null);
    setCreated(null);
  }

  const set = (field: Field, value: string) =>
    setValues((v) => ({
      ...v,
      [field]: value,
      ...(field === "name" && !slugEdited ? { slug: slugify(value) } : {}),
    }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    if (!values.name.trim()) next.name = "You must fill in business name";
    if (!values.slug.trim()) next.slug = "You must fill in short name";
    if (!values.ownerName.trim()) next.ownerName = "You must fill in owner name";
    if (!values.ownerEmail.trim()) next.ownerEmail = "You must fill in owner email";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.ownerEmail.trim())) next.ownerEmail = "Enter a valid email";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setServerError(null);
    start(async () => {
      const res = await createTenant(values);
      if (!res.ok) {
        if (res.field && res.field in EMPTY) setErrors({ [res.field]: res.error });
        else setServerError(res.error);
        return;
      }
      setCreated({ email: res.email, password: res.password });
      router.refresh();
    });
  }

  const field = (key: Field, label: string, helpText?: string, type = "text") => (
    <FormControl
      label={label}
      htmlFor={`new-tenant-${key}`}
      isRequired
      isInvalid={!!errors[key]}
      errorMessage={errors[key]}
      helpText={helpText}
    >
      <Input
        id={`new-tenant-${key}`}
        type={type}
        value={values[key]}
        isFullWidth
        isInvalid={!!errors[key]}
        onChange={(e) => {
          if (key === "slug") setSlugEdited(true);
          set(key, e.target.value);
        }}
      />
    </FormControl>
  );

  return (
    <>
      <Button leftIcon={<Plus size={20} aria-hidden="true" />} onClick={() => setOpen(true)}>
        New tenant
      </Button>
      <Modal isOpen={open} onClose={close} size="md">
        <ModalContent>
          <ModalHeader>
            {created ? "Tenant created" : "New tenant"}
            <ModalCloseButton />
          </ModalHeader>
          {created ? (
            <>
              <ModalBody>
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                  <Banner variant="warning">
                    Copy the password now. It is shown only once and the owner changes it on first sign-in.
                  </Banner>
                  <InfoList
                    rows={[
                      { label: "Email", value: created.email },
                      { label: "Password", value: created.password },
                    ]}
                  />
                </div>
              </ModalBody>
              <ModalFooter>
                <ButtonGroup footer>
                  <Button type="button" onClick={close}>
                    Done
                  </Button>
                </ButtonGroup>
              </ModalFooter>
            </>
          ) : (
            <form onSubmit={submit} noValidate>
              <ModalBody>
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
                  {serverError && <Banner variant="danger">{serverError}</Banner>}
                  {field("name", "Business name")}
                  {field("slug", "Short name", "Lowercase letters, numbers and hyphens. Used in crew login emails.")}
                  {field("ownerName", "Owner name")}
                  {field("ownerEmail", "Owner email", "The owner signs in with this email.", "email")}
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
          )}
        </ModalContent>
      </Modal>
    </>
  );
}
