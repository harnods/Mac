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
  toast,
} from "@/pixel";
import { Plus } from "@/pixel/icons";
import { MasterDataCombobox } from "@/components/employees/master-data-combobox";
import type { ActionResult } from "@/app/actions/employees";

export type MasterDataValues = { name: string; sortOrder: number; departmentId: string | null };

type FormProps = {
  title: string;
  showSortOrder?: boolean;
  departmentOptions?: { id: string; name: string }[];
  onCreateDepartment?: (input: unknown) => Promise<ActionResult>;
};

/**
 * The create / edit form for one master-data record (department, job level,
 * job position, employment type) in a Pixel Modal. Errors sit inline: a
 * missing field under the field, a server error in a danger Banner.
 */
export function MasterDataFormModal({
  isOpen,
  onClose,
  mode,
  initial,
  title,
  showSortOrder = false,
  departmentOptions,
  onCreateDepartment,
  onSubmit,
}: FormProps & {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  initial: MasterDataValues;
  onSubmit: (input: Record<string, unknown>) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(initial.name);
  const [sortOrder, setSortOrder] = useState(String(initial.sortOrder));
  const [departmentId, setDepartmentId] = useState<string | null>(initial.departmentId);
  const [errors, setErrors] = useState<{ name?: string; department?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const showDepartment = !!departmentOptions;
  const noun = title.toLowerCase();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "You must fill in name";
    if (showDepartment && !departmentId) next.department = "You must select department";
    setErrors(next);
    if (Object.keys(next).length) return;
    setServerError(null);
    start(async () => {
      const input: Record<string, unknown> = { name: name.trim() };
      if (showSortOrder) input.sort_order = Number(sortOrder);
      if (showDepartment) input.department_id = departmentId;
      const res = await onSubmit(input);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      toast.success(mode === "create" ? `${title} created` : `${title} updated`);
      onClose();
      router.refresh();
    });
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalContent>
        <ModalHeader>
          {mode === "create" ? `New ${noun}` : `Edit ${noun}`}
          <ModalCloseButton />
        </ModalHeader>
        <form onSubmit={handleSubmit} noValidate>
          <ModalBody>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--mp-spacing-5)" }}>
              {serverError && <Banner variant="danger">{serverError}</Banner>}
              <FormControl
                label="Name"
                htmlFor="mdata-name"
                isRequired
                isInvalid={!!errors.name}
                errorMessage={errors.name}
              >
                <Input
                  id="mdata-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  isInvalid={!!errors.name}
                  isFullWidth
                  autoFocus
                />
              </FormControl>
              {showSortOrder && (
                <FormControl label="Sort order" htmlFor="mdata-sort">
                  <Input
                    id="mdata-sort"
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    isFullWidth
                  />
                </FormControl>
              )}
              {showDepartment && (
                <FormControl
                  label="Department"
                  isRequired
                  isInvalid={!!errors.department}
                  errorMessage={errors.department}
                >
                  <MasterDataCombobox
                    options={departmentOptions!}
                    value={departmentId}
                    onChange={setDepartmentId}
                    placeholder="Select department"
                    entityLabel="Department"
                    isInvalid={!!errors.department}
                    onCreate={(depName) =>
                      onCreateDepartment
                        ? onCreateDepartment({ name: depName })
                        : Promise.resolve({ ok: false, error: "Cannot create department here" })
                    }
                  />
                </FormControl>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonGroup footer>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={pending}>
                {mode === "create" ? "Save" : "Save changes"}
              </Button>
            </ButtonGroup>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}

/** The "New {entity}" title-bar button (and empty-state CTA) for a master-data list. */
export function AddMasterDataButton({
  title,
  showSortOrder = false,
  departmentOptions,
  onCreateDepartment,
  onCreate,
  variant = "primary",
}: FormProps & {
  onCreate: (input: unknown) => Promise<ActionResult>;
  variant?: "primary" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  // Remount the form on every open so it starts empty.
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <Button
        variant={variant}
        leftIcon={<Plus size={20} aria-hidden="true" />}
        onClick={() => {
          setFormKey((k) => k + 1);
          setOpen(true);
        }}
      >
        New {title.toLowerCase()}
      </Button>
      {open && (
        <MasterDataFormModal
          key={formKey}
          isOpen={open}
          onClose={() => setOpen(false)}
          mode="create"
          initial={{ name: "", sortOrder: 0, departmentId: null }}
          title={title}
          showSortOrder={showSortOrder}
          departmentOptions={departmentOptions}
          onCreateDepartment={onCreateDepartment}
          onSubmit={onCreate}
        />
      )}
    </>
  );
}
